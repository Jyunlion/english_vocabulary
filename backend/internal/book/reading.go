package book

import (
	"context"
	"errors"
	"fmt"
	"slices"

	"github.com/jackc/pgx/v5"
)

type Paragraph struct {
	Text        string   `json:"text"`
	Translation string   `json:"translation"`
	Focus       []string `json:"focus"`
}

type ReadingTitle struct {
	ID              int64   `json:"id"`
	Title           string  `json:"title"`
	Translation     string  `json:"translation"`
	Page            int     `json:"page"`
	Extra           bool    `json:"extra"`
	Own             bool    `json:"own"`
	Finished        bool    `json:"finished"`
	GapCount        int     `json:"gapCount"`
	GapsRight       *int    `json:"gapsRight"`
	GapsMissed      int     `json:"gapsMissed"`
	QuestionsMissed int     `json:"questionsMissed"`
	MissedOn        *string `json:"missedOn"`
}

type Reading struct {
	ReadingTitle
	Paragraphs []Paragraph `json:"paragraphs"`
	Questions  []Question  `json:"questions"`
	Gaps       []Gap       `json:"gaps"`
}

type ReadingWithWords struct {
	Reading
	WordIDs []int64 `json:"wordIds"`
}

type ImportReading struct {
	Title       string      `json:"title"`
	Translation string      `json:"translation"`
	Page        int         `json:"page"`
	Extra       bool        `json:"extra"`
	Paragraphs  []Paragraph `json:"paragraphs"`
	Questions   []Question  `json:"questions"`
	Gaps        []Gap       `json:"gaps"`
}

func (r ImportReading) validate() error {
	if r.Title == "" || r.Translation == "" || r.Page < 1 || len(r.Paragraphs) == 0 {
		return errors.New("title, translation, page and paragraphs are required")
	}
	for _, paragraph := range r.Paragraphs {
		if err := validateText(paragraph.Text, paragraph.Translation, paragraph.Focus); err != nil {
			return err
		}
	}
	for i, question := range r.Questions {
		if err := question.validate(len(r.Paragraphs)); err != nil {
			return fmt.Errorf("question %d: %w", i+1, err)
		}
	}
	return validateGaps(r.Gaps, r.Paragraphs)
}

func importReading(ctx context.Context, tx pgx.Tx, reading ImportReading) error {
	questions := reading.Questions
	if questions == nil {
		questions = []Question{}
	}
	gaps := reading.Gaps
	if gaps == nil {
		gaps = []Gap{}
	}
	_, err := tx.Exec(ctx, `
		DELETE FROM reading_answers USING readings
		WHERE readings.id = reading_id AND title = $1 AND NOT is_own
		  AND CASE kind WHEN 'passage-gap' THEN gaps -> (place - 1) IS DISTINCT FROM $3::jsonb -> (place - 1)
		      ELSE questions -> (place - 1) IS DISTINCT FROM $2::jsonb -> (place - 1) END`,
		reading.Title, questions, gaps)
	if err != nil {
		return err
	}
	_, err = tx.Exec(ctx, `
		INSERT INTO readings (title, translation, page, is_extra, paragraphs, questions, gaps)
		VALUES ($1, $2, $3, $4, $5, $6, $7)
		ON CONFLICT (title) DO UPDATE
		SET translation = excluded.translation, page = excluded.page,
		    is_extra = excluded.is_extra, paragraphs = excluded.paragraphs,
		    questions = excluded.questions, gaps = excluded.gaps
		WHERE NOT readings.is_own`,
		reading.Title, reading.Translation, reading.Page, reading.Extra, reading.Paragraphs, questions, gaps)
	return err
}

const (
	titleColumns = `id, title, translation, page, is_extra, is_own, finished_at IS NOT NULL, jsonb_array_length(gaps),
	gaps_right, coalesce(gaps_missed, 0), coalesce(questions_missed, 0), missed_on`
	readingsWithAnswers = `readings LEFT JOIN (
		SELECT reading_id,
		       CASE WHEN bool_or(kind = 'passage-gap') THEN count(*) FILTER (WHERE kind = 'passage-gap' AND is_right) END AS gaps_right,
		       count(*) FILTER (WHERE kind = 'passage-gap' AND NOT is_right AND NOT redone_right) AS gaps_missed,
		       count(*) FILTER (WHERE kind = 'reading-question' AND NOT is_right AND NOT redone_right) AS questions_missed,
		       to_char(max(coalesce(redone_on, answered_on)) FILTER (WHERE NOT is_right AND NOT redone_right), 'YYYY-MM-DD') AS missed_on
		FROM reading_answers GROUP BY reading_id
	) answers ON answers.reading_id = readings.id`
)

func (t *ReadingTitle) columns() []any {
	return []any{&t.ID, &t.Title, &t.Translation, &t.Page, &t.Extra, &t.Own, &t.Finished, &t.GapCount, &t.GapsRight, &t.GapsMissed, &t.QuestionsMissed, &t.MissedOn}
}

func (s *Store) Readings(ctx context.Context) ([]ReadingTitle, error) {
	rows, err := s.pool.Query(ctx, `
		SELECT `+titleColumns+`
		FROM `+readingsWithAnswers+` ORDER BY page, id`)
	if err != nil {
		return nil, fmt.Errorf("list readings: %w", err)
	}
	return pgx.CollectRows(rows, pgx.RowToStructByPos[ReadingTitle])
}

func (s *Store) Reading(ctx context.Context, id int64) (Reading, error) {
	var reading Reading
	err := s.pool.QueryRow(ctx, `
		SELECT `+titleColumns+`, paragraphs, questions, gaps
		FROM `+readingsWithAnswers+` WHERE id = $1`, id).
		Scan(append(reading.columns(), &reading.Paragraphs, &reading.Questions, &reading.Gaps)...)
	if errors.Is(err, pgx.ErrNoRows) {
		return Reading{}, ErrNotFound
	}
	if err != nil {
		return Reading{}, fmt.Errorf("read reading %d: %w", id, err)
	}
	if reading.Own {
		headwords, err := s.headwords(ctx)
		if err != nil {
			return Reading{}, err
		}
		markBookWords(reading.Paragraphs, headwords)
	}
	return reading, nil
}

func (s *Store) FinishReading(ctx context.Context, id int64) (isFirstTime bool, err error) {
	tag, err := s.pool.Exec(ctx, `UPDATE readings SET finished_at = now() WHERE id = $1 AND finished_at IS NULL`, id)
	if err != nil {
		return false, fmt.Errorf("finish reading %d: %w", id, err)
	}
	if tag.RowsAffected() > 0 {
		return true, nil
	}
	var exists bool
	if err := s.pool.QueryRow(ctx, `SELECT EXISTS (SELECT 1 FROM readings WHERE id = $1)`, id).Scan(&exists); err != nil {
		return false, fmt.Errorf("find reading %d: %w", id, err)
	}
	if !exists {
		return false, ErrNotFound
	}
	return false, nil
}

func (s *Store) ReadingWordIDs(ctx context.Context, id int64) ([]int64, error) {
	reading, err := s.Reading(ctx, id)
	if err != nil {
		return nil, err
	}
	headwords, err := s.headwords(ctx)
	if err != nil {
		return nil, err
	}
	return headwords.wordIDs(reading), nil
}

func (s *Store) CountInUnfinishedStories(ctx context.Context, wordIDs []int64) (map[int64]int, error) {
	counts := map[int64]int{}
	if len(wordIDs) == 0 {
		return counts, nil
	}
	headwords, err := s.headwords(ctx)
	if err != nil {
		return nil, err
	}
	wanted := map[string]bool{}
	for headword, places := range headwords {
		wanted[headword] = slices.ContainsFunc(places, func(place headwordPlace) bool { return slices.Contains(wordIDs, place.id) })
	}
	rows, err := s.pool.Query(ctx, `
		SELECT id, ARRAY(SELECT jsonb_path_query(paragraphs, '$[*].focus[*]') #>> '{}')
		FROM readings WHERE is_extra AND finished_at IS NULL`)
	if err != nil {
		return nil, fmt.Errorf("list words in stories: %w", err)
	}
	var id int64
	var marked []string
	_, err = pgx.ForEachRow(rows, []any{&id, &marked}, func() error {
		used := map[string]bool{}
		for _, focus := range marked {
			for _, form := range lookupForms(focus) {
				if wanted[form] {
					used[form] = true
				}
			}
		}
		counts[id] = len(used)
		return nil
	})
	if err != nil {
		return nil, fmt.Errorf("read words in stories: %w", err)
	}
	return counts, nil
}

func (s *Store) ReadingsWithWords(ctx context.Context) ([]ReadingWithWords, error) {
	headwords, err := s.headwords(ctx)
	if err != nil {
		return nil, err
	}
	rows, err := s.pool.Query(ctx, `
		SELECT `+titleColumns+`, paragraphs, questions, gaps
		FROM `+readingsWithAnswers+` ORDER BY page, id`)
	if err != nil {
		return nil, fmt.Errorf("list whole readings: %w", err)
	}
	readings, err := pgx.CollectRows(rows, func(row pgx.CollectableRow) (ReadingWithWords, error) {
		var reading Reading
		err := row.Scan(append(reading.columns(), &reading.Paragraphs, &reading.Questions, &reading.Gaps)...)
		if reading.Own {
			markBookWords(reading.Paragraphs, headwords)
		}
		return ReadingWithWords{Reading: reading, WordIDs: headwords.wordIDs(reading)}, err
	})
	if err != nil {
		return nil, fmt.Errorf("read whole readings: %w", err)
	}
	return readings, nil
}

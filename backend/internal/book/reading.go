package book

import (
	"context"
	"errors"
	"fmt"
	"strings"
	"time"

	"github.com/jackc/pgx/v5"
)

type Paragraph struct {
	Text        string            `json:"text"`
	Translation string            `json:"translation"`
	Focus       []string          `json:"focus"`
	Senses      map[string]string `json:"senses,omitempty"`
}

type ReadingTitle struct {
	ID            int64  `json:"id"`
	Title         string `json:"title"`
	Translation   string `json:"translation"`
	Page          int    `json:"page"`
	Extra         bool   `json:"extra"`
	Own           bool   `json:"own"`
	GapCount      int    `json:"gapCount"`
	QuestionCount int    `json:"questionCount"`
	WordCount     int    `json:"wordCount"`
	Opening       string `json:"opening,omitempty"`
	ReadingProgress
}

type ReadingProgress struct {
	Finished        bool       `json:"finished"`
	GapsRight       *int       `json:"gapsRight"`
	QuestionsRight  *int       `json:"questionsRight"`
	GapsMissed      int        `json:"gapsMissed"`
	QuestionsMissed int        `json:"questionsMissed"`
	MissedOn        *string    `json:"missedOn"`
	FinishedAt      *time.Time `json:"finishedAt"`
	ReadSeconds     *int       `json:"readSeconds"`
	Liked           bool       `json:"liked"`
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
		if err := validateSenses(paragraph); err != nil {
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

func validateSenses(paragraph Paragraph) error {
	for word, sense := range paragraph.Senses {
		if sense == "" || !strings.Contains(strings.ToLower(paragraph.Text), word) {
			return fmt.Errorf("sense %q of %q does not fit the text", sense, word)
		}
	}
	return nil
}

func importReadings(ctx context.Context, tx pgx.Tx, readings []ImportReading) error {
	batch := &pgx.Batch{}
	for _, reading := range readings {
		queueReading(batch, reading)
	}
	return tx.SendBatch(ctx, batch).Close()
}

func queueReading(batch *pgx.Batch, reading ImportReading) {
	questions := reading.Questions
	if questions == nil {
		questions = []Question{}
	}
	gaps := reading.Gaps
	if gaps == nil {
		gaps = []Gap{}
	}
	named("reading", reading.Title, batch.Queue(`
		DELETE FROM reading_answers USING readings
		WHERE readings.id = reading_id AND title = $1 AND NOT is_own
		  AND CASE kind WHEN 'passage-gap' THEN gaps -> (place - 1) IS DISTINCT FROM $3::jsonb -> (place - 1)
		      ELSE questions -> (place - 1) IS DISTINCT FROM $2::jsonb -> (place - 1) END`,
		reading.Title, questions, gaps))
	named("reading", reading.Title, batch.Queue(`
		INSERT INTO readings (title, translation, page, is_extra, paragraphs, questions, gaps)
		VALUES ($1, $2, $3, $4, $5, $6, $7)
		ON CONFLICT (title) DO UPDATE
		SET translation = excluded.translation, page = excluded.page,
		    is_extra = excluded.is_extra, paragraphs = excluded.paragraphs,
		    questions = excluded.questions, gaps = excluded.gaps
		WHERE NOT readings.is_own`,
		reading.Title, reading.Translation, reading.Page, reading.Extra, reading.Paragraphs, questions, gaps))
}

const (
	titleColumns = `id, title, translation, page, is_extra, is_own, jsonb_array_length(gaps), jsonb_array_length(questions), word_count,
	CASE WHEN is_extra AND translation ~ '([^）]|（簡單）|（對話）)$'
	     THEN coalesce(substring(paragraphs->0->>'translation' FROM '^[^。！？]+[。！？]+[」』）]*'), '') ELSE '' END,
	finished_at IS NOT NULL, gaps_right, questions_right, coalesce(gaps_missed, 0), coalesce(questions_missed, 0), missed_on, finished_at, read_seconds, liked_at IS NOT NULL`
	readingsWithAnswers = `readings LEFT JOIN (
		SELECT reading_id,
		       CASE WHEN bool_or(kind = 'passage-gap') THEN count(*) FILTER (WHERE kind = 'passage-gap' AND is_right) END AS gaps_right,
		       CASE WHEN bool_or(kind = 'reading-question') THEN count(*) FILTER (WHERE kind = 'reading-question' AND is_right) END AS questions_right,
		       count(*) FILTER (WHERE kind = 'passage-gap' AND NOT is_right AND NOT redone_right) AS gaps_missed,
		       count(*) FILTER (WHERE kind = 'reading-question' AND NOT is_right AND NOT redone_right) AS questions_missed,
		       to_char(max(coalesce(redone_on, answered_on)) FILTER (WHERE NOT is_right AND NOT redone_right), 'YYYY-MM-DD') AS missed_on
		FROM reading_answers GROUP BY reading_id
	) answers ON answers.reading_id = readings.id`
)

func (t *ReadingTitle) columns() []any {
	return []any{&t.ID, &t.Title, &t.Translation, &t.Page, &t.Extra, &t.Own, &t.GapCount, &t.QuestionCount, &t.WordCount, &t.Opening, &t.Finished, &t.GapsRight, &t.QuestionsRight, &t.GapsMissed, &t.QuestionsMissed, &t.MissedOn, &t.FinishedAt, &t.ReadSeconds, &t.Liked}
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

func (s *Store) FinishReading(ctx context.Context, id int64, at time.Time, seconds *int) (isFirstTime bool, err error) {
	tag, err := s.pool.Exec(ctx, `UPDATE readings SET finished_at = $2, read_seconds = $3 WHERE id = $1 AND finished_at IS NULL`, id, at, seconds)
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

func (s *Store) ReopenReading(ctx context.Context, tx pgx.Tx, id int64) (finishedAt *time.Time, err error) {
	err = tx.QueryRow(ctx, `
		UPDATE readings SET finished_at = NULL, read_seconds = NULL
		FROM (SELECT id, finished_at FROM readings WHERE id = $1 FOR UPDATE) AS before
		WHERE readings.id = before.id
		RETURNING before.finished_at`, id).Scan(&finishedAt)
	if errors.Is(err, pgx.ErrNoRows) {
		return nil, ErrNotFound
	}
	if err != nil {
		return nil, fmt.Errorf("reopen reading %d: %w", id, err)
	}
	return finishedAt, nil
}

func (s *Store) LikeReading(ctx context.Context, id int64, liked bool) error {
	tag, err := s.pool.Exec(ctx, `UPDATE readings SET liked_at = CASE WHEN $2 THEN coalesce(liked_at, now()) END WHERE id = $1`, id, liked)
	if err != nil {
		return fmt.Errorf("like reading %d: %w", id, err)
	}
	if tag.RowsAffected() == 0 {
		return ErrNotFound
	}
	return nil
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
	rows, err := s.pool.Query(ctx, `SELECT DISTINCT lower(headword) FROM words WHERE id = ANY ($1)`, wordIDs)
	if err != nil {
		return nil, fmt.Errorf("list wanted words: %w", err)
	}
	headwords, err := pgx.CollectRows(rows, pgx.RowTo[string])
	if err != nil {
		return nil, fmt.Errorf("read wanted words: %w", err)
	}
	stories, err := s.readStories(ctx)
	if err != nil {
		return nil, err
	}
	rows, err = s.pool.Query(ctx, `SELECT id FROM readings WHERE is_extra AND finished_at IS NULL`)
	if err != nil {
		return nil, fmt.Errorf("list unfinished stories: %w", err)
	}
	unfinished, err := pgx.CollectRows(rows, pgx.RowTo[int64])
	if err != nil {
		return nil, fmt.Errorf("read unfinished stories: %w", err)
	}
	for _, id := range unfinished {
		for _, headword := range headwords {
			if stories.forms[id][headword] {
				counts[id]++
			}
		}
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
		reading.Opening = ""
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

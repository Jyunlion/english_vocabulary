package study

import (
	"context"
	"errors"
	"fmt"
	"slices"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
)

const (
	listedMissedUses = 60
	listedUseResults = 60
)

var (
	ErrInvalidUse = errors.New("use answer is not valid")
	useClues      = []string{"preposition", "collocation", "word-form", "near-synonym", "heard-sentence"}
)

type UseAnswer struct {
	WordID  int64  `json:"wordId"`
	Clue    string `json:"clue"`
	IsRight bool   `json:"isRight"`
}

type MissedUse struct {
	WordID int64  `json:"wordId"`
	Clue   string `json:"clue"`
	On     string `json:"on"`
}

type UseAnswers struct {
	Missed  []MissedUse       `json:"missed"`
	Results map[string][]bool `json:"results"`
}

type BackupUseAnswer struct {
	WordKey
	ID         uuid.UUID `json:"id"`
	Clue       string    `json:"clue"`
	IsRight    bool      `json:"isRight"`
	AnsweredOn time.Time `json:"answeredOn"`
	AnsweredAt time.Time `json:"answeredAt"`
}

func (a BackupUseAnswer) valid() bool {
	return slices.Contains(useClues, a.Clue) && !a.AnsweredOn.IsZero() && !a.AnsweredAt.IsZero()
}

func (s *Service) RecordUse(ctx context.Context, id uuid.UUID, answer UseAnswer) error {
	if !slices.Contains(useClues, answer.Clue) || answer.WordID <= 0 {
		return ErrInvalidUse
	}
	err := s.recordAnswer(ctx, id, func(tx pgx.Tx) error {
		_, err := tx.Exec(ctx, `
			INSERT INTO use_answers (id, word_id, clue, is_right, answered_on, answered_at)
			SELECT $1, id, $3, $4, $5, $6 FROM words WHERE id = $2`,
			id, answer.WordID, answer.Clue, answer.IsRight, s.dayOf(ctx), s.momentOf(ctx))
		return err
	})
	if err != nil {
		return fmt.Errorf("record use answer: %w", err)
	}
	return nil
}

func (s *Service) recordAnswer(ctx context.Context, id uuid.UUID, record func(pgx.Tx) error) error {
	return pgx.BeginFunc(ctx, s.store.pool, func(tx pgx.Tx) error {
		added, err := tx.Exec(ctx, `
			INSERT INTO activities (id, kind, done_on) VALUES ($1, $2, $3) ON CONFLICT DO NOTHING`, id, Practice, s.dayOf(ctx))
		if err != nil || added.RowsAffected() == 0 {
			return err
		}
		return record(tx)
	})
}

func (s *Service) UseAnswers(ctx context.Context) (UseAnswers, error) {
	answers := UseAnswers{Results: map[string][]bool{}}
	rows, err := s.store.pool.Query(ctx, `
		SELECT word_id, clue, to_char(missed_on, 'YYYY-MM-DD') FROM (
			SELECT word_id, clue,
			       max(answered_on) FILTER (WHERE NOT is_right) AS missed_on,
			       max(answered_on) FILTER (WHERE is_right) AS right_on
			FROM use_answers GROUP BY word_id, clue
		) latest JOIN words ON words.id = word_id
		WHERE missed_on IS NOT NULL AND (right_on IS NULL OR right_on <= missed_on)
		  AND CASE clue
		      WHEN 'preposition' THEN headword IN (SELECT headword FROM word_patterns)
		      WHEN 'collocation' THEN headword IN (SELECT headword FROM word_collocations)
		      WHEN 'word-form' THEN headword IN (SELECT headword FROM word_forms)
		      WHEN 'near-synonym' THEN headword IN (SELECT headword FROM near_synonyms)
		      ELSE true END
		ORDER BY missed_on DESC, word_id, clue LIMIT $1`, listedMissedUses)
	if err != nil {
		return UseAnswers{}, fmt.Errorf("list missed uses: %w", err)
	}
	if answers.Missed, err = pgx.CollectRows(rows, pgx.RowToStructByPos[MissedUse]); err != nil {
		return UseAnswers{}, fmt.Errorf("read missed uses: %w", err)
	}
	slices.Reverse(answers.Missed)
	rows, err = s.store.pool.Query(ctx, `
		SELECT clue, is_right FROM (
			SELECT id, clue, is_right, answered_at, row_number() OVER (PARTITION BY clue ORDER BY answered_at DESC, id DESC) AS place
			FROM (
				SELECT id, clue, is_right, answered_at FROM use_answers
				UNION ALL
				SELECT id, CASE WHEN is_by_ear THEN 'heard-question' ELSE kind END, is_right, answered_at FROM reading_answers
			) answers
		) recent
		WHERE place <= $1 ORDER BY clue, place DESC`, listedUseResults)
	if err != nil {
		return UseAnswers{}, fmt.Errorf("list use results: %w", err)
	}
	var clue string
	var isRight bool
	if _, err = pgx.ForEachRow(rows, []any{&clue, &isRight}, func() error {
		answers.Results[clue] = append(answers.Results[clue], isRight)
		return nil
	}); err != nil {
		return UseAnswers{}, fmt.Errorf("read use results: %w", err)
	}
	return answers, nil
}

func backupUseAnswers(ctx context.Context, tx pgx.Tx) ([]BackupUseAnswer, error) {
	rows, err := tx.Query(ctx, `
		SELECT s.part, s.group_title, s.affix, w.headword, a.id, a.clue, a.is_right, a.answered_on, a.answered_at
		FROM use_answers a JOIN words w ON w.id = a.word_id JOIN sections s ON s.id = w.section_id
		ORDER BY a.answered_at, a.id`)
	if err != nil {
		return nil, err
	}
	return pgx.CollectRows(rows, func(row pgx.CollectableRow) (BackupUseAnswer, error) {
		var a BackupUseAnswer
		err := row.Scan(&a.Part, &a.Group, &a.Affix, &a.Headword, &a.ID, &a.Clue, &a.IsRight, &a.AnsweredOn, &a.AnsweredAt)
		return a, err
	})
}

func restoreUseAnswers(ctx context.Context, tx pgx.Tx, answers []BackupUseAnswer, wordIDs map[WordKey]int64) error {
	if answers == nil {
		return nil
	}
	if _, err := tx.Exec(ctx, `DELETE FROM use_answers`); err != nil {
		return err
	}
	rows := make([][]any, 0, len(answers))
	for _, a := range answers {
		if id, found := wordIDs[a.WordKey]; found {
			rows = append(rows, []any{a.ID, id, a.Clue, a.IsRight, a.AnsweredOn, a.AnsweredAt})
		}
	}
	_, err := tx.CopyFrom(ctx, pgx.Identifier{"use_answers"}, []string{"id", "word_id", "clue", "is_right", "answered_on", "answered_at"}, pgx.CopyFromRows(rows))
	return err
}

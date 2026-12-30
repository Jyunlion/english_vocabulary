package study

import (
	"context"
	"errors"
	"fmt"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
)

const (
	maxExamQuestions  = 100
	listedExamResults = 10
)

var ErrInvalidExamResult = errors.New("exam result is not valid")

type ExamResult struct {
	ID          uuid.UUID `json:"id"`
	TakenOn     time.Time `json:"takenOn"`
	SubmittedAt time.Time `json:"submittedAt"`
	Correct     int       `json:"correct"`
	Total       int       `json:"total"`
}

type ListedExamResult struct {
	ID          uuid.UUID `json:"id"`
	Date        string    `json:"date"`
	SubmittedAt string    `json:"submittedAt"`
	Correct     int       `json:"correct"`
	Total       int       `json:"total"`
}

func (r ExamResult) valid() bool {
	return r.Total > 0 && r.Total <= maxExamQuestions && r.Correct >= 0 && r.Correct <= r.Total &&
		!r.TakenOn.IsZero() && !r.SubmittedAt.IsZero()
}

func (s *Service) SaveExamResult(ctx context.Context, id uuid.UUID, correct, total int) error {
	result := ExamResult{ID: id, TakenOn: s.dayOf(ctx), SubmittedAt: s.momentOf(ctx), Correct: correct, Total: total}
	if !result.valid() {
		return ErrInvalidExamResult
	}
	return s.store.addExamResult(ctx, result)
}

func (s *Service) ExamResults(ctx context.Context) ([]ListedExamResult, error) {
	rows, err := s.store.pool.Query(ctx, `
		SELECT id, to_char(taken_on, 'YYYY-MM-DD'), to_char(submitted_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'), correct, total
		FROM exam_results ORDER BY taken_on DESC, submitted_at DESC, id LIMIT $1`, listedExamResults)
	if err != nil {
		return nil, fmt.Errorf("list exam results: %w", err)
	}
	results, err := pgx.CollectRows(rows, pgx.RowToStructByPos[ListedExamResult])
	if err != nil {
		return nil, fmt.Errorf("list exam results: %w", err)
	}
	return results, nil
}

func (s *Store) addExamResult(ctx context.Context, result ExamResult) error {
	err := pgx.BeginFunc(ctx, s.pool, func(tx pgx.Tx) error {
		added, err := tx.Exec(ctx, `
			INSERT INTO exam_results (id, taken_on, submitted_at, correct, total) VALUES ($1, $2, $3, $4, $5) ON CONFLICT DO NOTHING`,
			result.ID, result.TakenOn, result.SubmittedAt, result.Correct, result.Total)
		if err != nil || added.RowsAffected() == 0 {
			return err
		}
		_, err = tx.Exec(ctx, `
			INSERT INTO activities (id, kind, done_on) SELECT gen_random_uuid(), $1, $2 FROM generate_series(1, $3::integer)`,
			Practice, result.TakenOn, result.Total)
		return err
	})
	if err != nil {
		return fmt.Errorf("add exam result: %w", err)
	}
	return nil
}

func backupExamResults(ctx context.Context, tx pgx.Tx) ([]ExamResult, error) {
	rows, err := tx.Query(ctx, `SELECT id, taken_on, submitted_at, correct, total FROM exam_results ORDER BY submitted_at, id`)
	if err != nil {
		return nil, err
	}
	return pgx.CollectRows(rows, pgx.RowToStructByPos[ExamResult])
}

func restoreExamResults(ctx context.Context, tx pgx.Tx, results []ExamResult) error {
	if results == nil {
		return nil
	}
	if _, err := tx.Exec(ctx, `DELETE FROM exam_results`); err != nil {
		return err
	}
	rows := make([][]any, 0, len(results))
	for _, result := range results {
		rows = append(rows, []any{result.ID, result.TakenOn, result.SubmittedAt, result.Correct, result.Total})
	}
	_, err := tx.CopyFrom(ctx, pgx.Identifier{"exam_results"}, []string{"id", "taken_on", "submitted_at", "correct", "total"}, pgx.CopyFromRows(rows))
	return err
}

package study

import (
	"context"
	"fmt"
	"slices"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
)

const mostReadingPlaces = 100

var readingAnswerKinds = []string{"reading-question", "passage-gap"}

type ReadingAnswer struct {
	ReadingID int64  `json:"readingId"`
	Kind      string `json:"kind"`
	Place     int    `json:"place"`
	IsRight   bool   `json:"isRight"`
	IsByEar   bool   `json:"isByEar"`
}

type BackupReadingAnswer struct {
	ID          uuid.UUID  `json:"id"`
	Title       string     `json:"title"`
	Kind        string     `json:"kind"`
	Place       int        `json:"place"`
	IsRight     bool       `json:"isRight"`
	AnsweredOn  time.Time  `json:"answeredOn"`
	AnsweredAt  time.Time  `json:"answeredAt"`
	RedoneOn    *time.Time `json:"redoneOn"`
	RedoneRight bool       `json:"redoneRight"`
	RedoneID    *uuid.UUID `json:"redoneId,omitempty"`
	IsByEar     bool       `json:"isByEar,omitempty"`
}

func (a BackupReadingAnswer) valid() bool {
	return isReadingAnswer(a.Kind, a.Place) && !a.AnsweredOn.IsZero() && !a.AnsweredAt.IsZero()
}

func isReadingAnswer(kind string, place int) bool {
	return slices.Contains(readingAnswerKinds, kind) && place >= 1 && place <= mostReadingPlaces
}

func (s *Service) RecordReadingAnswer(ctx context.Context, id uuid.UUID, answer ReadingAnswer) error {
	if !isReadingAnswer(answer.Kind, answer.Place) || answer.ReadingID <= 0 {
		return ErrInvalidUse
	}
	err := s.recordAnswer(ctx, id, func(tx pgx.Tx) error {
		_, err := tx.Exec(ctx, `
			INSERT INTO reading_answers (id, reading_id, kind, place, is_right, answered_on, answered_at, is_by_ear)
			SELECT $1, id, $3, $4, $5, $6, $7, $8 FROM readings
			WHERE id = $2 AND $4 <= jsonb_array_length(CASE WHEN $3 = 'passage-gap' THEN gaps ELSE questions END)
			ON CONFLICT (reading_id, kind, place) DO UPDATE
			SET redone_on = excluded.answered_on, redone_right = excluded.is_right, redone_id = excluded.id,
			    earlier_redone_on = reading_answers.redone_on, earlier_redone_right = reading_answers.redone_right, earlier_redone_id = reading_answers.redone_id
			WHERE NOT reading_answers.is_right AND reading_answers.answered_on < excluded.answered_on`,
			id, answer.ReadingID, answer.Kind, answer.Place, answer.IsRight, s.dayOf(ctx), s.momentOf(ctx), answer.IsByEar)
		return err
	})
	if err != nil {
		return fmt.Errorf("record reading answer: %w", err)
	}
	return nil
}

func undoReadingAnswer(ctx context.Context, tx pgx.Tx, id uuid.UUID) error {
	if _, err := tx.Exec(ctx, `DELETE FROM reading_answers WHERE id = $1`, id); err != nil {
		return err
	}
	_, err := tx.Exec(ctx, `
		UPDATE reading_answers
		SET redone_on = earlier_redone_on, redone_right = earlier_redone_right, redone_id = earlier_redone_id,
		    earlier_redone_on = NULL, earlier_redone_right = false, earlier_redone_id = NULL
		WHERE redone_id = $1`, id)
	return err
}

func backupReadingAnswers(ctx context.Context, tx pgx.Tx) ([]BackupReadingAnswer, error) {
	rows, err := tx.Query(ctx, `
		SELECT a.id, r.title, a.kind, a.place, a.is_right, a.answered_on, a.answered_at, a.redone_on, a.redone_right, a.redone_id, a.is_by_ear
		FROM reading_answers a JOIN readings r ON r.id = a.reading_id
		ORDER BY a.answered_at, a.id`)
	if err != nil {
		return nil, err
	}
	return pgx.CollectRows(rows, pgx.RowToStructByPos[BackupReadingAnswer])
}

func restoreReadingAnswers(ctx context.Context, tx pgx.Tx, answers []BackupReadingAnswer) error {
	if answers == nil {
		return nil
	}
	if _, err := tx.Exec(ctx, `DELETE FROM reading_answers`); err != nil {
		return err
	}
	batch := &pgx.Batch{}
	for _, a := range answers {
		batch.Queue(`
			INSERT INTO reading_answers (id, reading_id, kind, place, is_right, answered_on, answered_at, redone_on, redone_right, redone_id, is_by_ear)
			SELECT $1, id, $3, $4, $5, $6, $7, $8, $9, $10, $11 FROM readings WHERE title = $2
			ON CONFLICT DO NOTHING`,
			a.ID, a.Title, a.Kind, a.Place, a.IsRight, a.AnsweredOn, a.AnsweredAt, a.RedoneOn, a.RedoneRight, a.RedoneID, a.IsByEar)
	}
	return tx.SendBatch(ctx, batch).Close()
}

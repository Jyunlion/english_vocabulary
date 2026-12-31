package study

import (
	"context"
	"fmt"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
)

type ActivityKind string

const (
	Practice ActivityKind = "practice"
	Reading  ActivityKind = "reading"
)

type Activity struct {
	ID     uuid.UUID    `json:"id"`
	Kind   ActivityKind `json:"kind"`
	DoneOn time.Time    `json:"doneOn"`
}

func (a Activity) valid() bool {
	return (a.Kind == Practice || a.Kind == Reading) && !a.DoneOn.IsZero()
}

func (s *Service) RecordPractice(ctx context.Context, id uuid.UUID) error {
	return addActivity(ctx, s.store.pool, Activity{ID: id, Kind: Practice, DoneOn: s.dayOf(ctx)})
}

func (s *Service) UndoPractice(ctx context.Context, id uuid.UUID) error {
	err := pgx.BeginFunc(ctx, s.store.pool, func(tx pgx.Tx) error {
		if _, err := tx.Exec(ctx, `DELETE FROM use_answers WHERE id = $1`, id); err != nil {
			return err
		}
		if err := undoReadingAnswer(ctx, tx, id); err != nil {
			return err
		}
		_, err := tx.Exec(ctx, `DELETE FROM activities WHERE id = $1 AND kind = $2`, id, Practice)
		return err
	})
	if err != nil {
		return fmt.Errorf("undo practice: %w", err)
	}
	return nil
}

func (s *Service) FinishReading(ctx context.Context, id int64, seconds *int) error {
	return pgx.BeginFunc(ctx, s.store.pool, func(tx pgx.Tx) error {
		isFirstTime, err := s.book.FinishReading(ctx, tx, id, s.momentOf(ctx), seconds)
		if err != nil || !isFirstTime {
			return err
		}
		return addActivity(ctx, tx, Activity{ID: uuid.New(), Kind: Reading, DoneOn: s.dayOf(ctx)})
	})
}

func (s *Service) ReopenReading(ctx context.Context, id int64) error {
	return pgx.BeginFunc(ctx, s.store.pool, func(tx pgx.Tx) error {
		finishedAt, err := s.book.ReopenReading(ctx, tx, id)
		if err != nil || finishedAt == nil {
			return err
		}
		if _, err := tx.Exec(ctx, `
			DELETE FROM activities
			WHERE id = (SELECT id FROM activities WHERE kind = $1 AND done_on = $2 LIMIT 1)`, Reading, studyDay(*finishedAt, s.zone)); err != nil {
			return fmt.Errorf("remove the activity of reading %d: %w", id, err)
		}
		return nil
	})
}

type executor interface {
	Exec(ctx context.Context, statement string, arguments ...any) (pgconn.CommandTag, error)
}

func addActivity(ctx context.Context, db executor, activity Activity) error {
	_, err := db.Exec(ctx, `
		INSERT INTO activities (id, kind, done_on) VALUES ($1, $2, $3) ON CONFLICT DO NOTHING`, activity.ID, activity.Kind, activity.DoneOn)
	if err != nil {
		return fmt.Errorf("add activity: %w", err)
	}
	return nil
}

func (s *Store) activityDays(ctx context.Context) ([]time.Time, error) {
	rows, err := s.pool.Query(ctx, `SELECT DISTINCT done_on FROM activities`)
	if err != nil {
		return nil, fmt.Errorf("list activity days: %w", err)
	}
	return pgx.CollectRows(rows, pgx.RowTo[time.Time])
}

func backupActivities(ctx context.Context, tx pgx.Tx) ([]Activity, error) {
	rows, err := tx.Query(ctx, `SELECT id, kind, done_on FROM activities ORDER BY done_on, id`)
	if err != nil {
		return nil, err
	}
	return pgx.CollectRows(rows, pgx.RowToStructByPos[Activity])
}

func restoreActivities(ctx context.Context, tx pgx.Tx, activities []Activity) error {
	if activities == nil {
		return nil
	}
	if _, err := tx.Exec(ctx, `DELETE FROM activities`); err != nil {
		return err
	}
	rows := make([][]any, 0, len(activities))
	for _, activity := range activities {
		rows = append(rows, []any{activity.ID, string(activity.Kind), activity.DoneOn})
	}
	_, err := tx.CopyFrom(ctx, pgx.Identifier{"activities"}, []string{"id", "kind", "done_on"}, pgx.CopyFromRows(rows))
	return err
}

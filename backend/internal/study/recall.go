package study

import (
	"context"
	"fmt"
	"time"

	"github.com/jackc/pgx/v5"
)

const (
	recallDays   = 30
	upcomingDays = 7
)

type Recall struct {
	Reviewed   int `json:"reviewed"`
	Remembered int `json:"remembered"`
}

type DueDay struct {
	Date  string `json:"date"`
	Count int    `json:"count"`
}

func (s *Store) recall(ctx context.Context, since time.Time) (Recall, error) {
	var recall Recall
	err := s.pool.QueryRow(ctx, `
		SELECT count(*), count(*) FILTER (WHERE rating <> 'forgot')
		FROM reviews WHERE reviewed_on >= $1 AND prior_last_reviewed_on < reviewed_on`, since).
		Scan(&recall.Reviewed, &recall.Remembered)
	if err != nil {
		return Recall{}, fmt.Errorf("count remembered reviews: %w", err)
	}
	return recall, nil
}

func (s *Store) upcoming(ctx context.Context, today time.Time, days int) ([]DueDay, error) {
	rows, err := s.pool.Query(ctx, `
		SELECT to_char($1::date + day, 'YYYY-MM-DD'), (
			SELECT count(*) FROM cards WHERE due_on = $1::date + day OR (day = 1 AND due_on <= $1)
		)
		FROM generate_series(1, $2::int) day ORDER BY day`, today, days)
	if err != nil {
		return nil, fmt.Errorf("count upcoming reviews: %w", err)
	}
	return pgx.CollectRows(rows, pgx.RowToStructByPos[DueDay])
}

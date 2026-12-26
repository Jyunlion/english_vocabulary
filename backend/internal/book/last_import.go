package book

import (
	"context"
	"fmt"
	"time"
)

type LastImport struct {
	GlossCount int        `json:"glossCount"`
	ImportedAt *time.Time `json:"importedAt"`
	Unfinished bool       `json:"unfinished"`
}

func (s *Store) recordChange(ctx context.Context) error {
	_, err := s.pool.Exec(ctx, `
		INSERT INTO last_import (changed_at) VALUES (clock_timestamp())
		ON CONFLICT (only_row) DO UPDATE SET changed_at = excluded.changed_at`)
	if err != nil {
		return fmt.Errorf("record change: %w", err)
	}
	return nil
}

func (s *Store) FinishImport(ctx context.Context) error {
	_, err := s.pool.Exec(ctx, `
		INSERT INTO last_import (imported_at) VALUES (clock_timestamp())
		ON CONFLICT (only_row) DO UPDATE SET imported_at = excluded.imported_at`)
	if err != nil {
		return fmt.Errorf("finish import: %w", err)
	}
	return nil
}

func (s *Store) LastImport(ctx context.Context) (LastImport, error) {
	var last LastImport
	err := s.pool.QueryRow(ctx, `
		SELECT
			(SELECT count(*) FROM glosses),
			(SELECT imported_at FROM last_import),
			coalesce((SELECT changed_at > coalesce(imported_at, '-infinity') FROM last_import), false)`,
	).Scan(&last.GlossCount, &last.ImportedAt, &last.Unfinished)
	if err != nil {
		return LastImport{}, fmt.Errorf("last import: %w", err)
	}
	return last, nil
}

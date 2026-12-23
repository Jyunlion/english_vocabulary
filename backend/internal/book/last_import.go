package book

import (
	"context"
	"fmt"
	"time"

	"github.com/jackc/pgx/v5"
)

type LastImport struct {
	GlossCount int        `json:"glossCount"`
	ImportedAt *time.Time `json:"importedAt"`
}

func recordImport(ctx context.Context, tx pgx.Tx) error {
	_, err := tx.Exec(ctx, `
		INSERT INTO last_import (imported_at) VALUES (now())
		ON CONFLICT (only_row) DO UPDATE SET imported_at = excluded.imported_at`)
	return err
}

func (s *Store) LastImport(ctx context.Context) (LastImport, error) {
	var last LastImport
	err := s.pool.QueryRow(ctx, `
		SELECT (SELECT count(*) FROM glosses), (SELECT imported_at FROM last_import)`,
	).Scan(&last.GlossCount, &last.ImportedAt)
	if err != nil {
		return LastImport{}, fmt.Errorf("last import: %w", err)
	}
	return last, nil
}

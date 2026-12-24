package book

import (
	"context"
	"errors"
	"fmt"

	"github.com/jackc/pgx/v5"
)

type ImportOrigin struct {
	Headword string `json:"headword"`
	Text     string `json:"text"`
}

func (o ImportOrigin) validate() error {
	if o.Headword == "" || o.Text == "" {
		return errors.New("headword and text are required")
	}
	return nil
}

func importOrigins(ctx context.Context, tx pgx.Tx, origins []ImportOrigin) error {
	if len(origins) == 0 {
		return nil
	}
	if _, err := tx.Exec(ctx, `DELETE FROM word_origins`); err != nil {
		return err
	}
	_, err := tx.CopyFrom(ctx, pgx.Identifier{"word_origins"}, []string{"headword", "text"},
		pgx.CopyFromSlice(len(origins), func(i int) ([]any, error) {
			return []any{origins[i].Headword, origins[i].Text}, nil
		}))
	return err
}

func (s *Store) addOrigins(ctx context.Context, words []Word) error {
	headwords := make([]string, len(words))
	for i, word := range words {
		headwords[i] = word.Headword
	}
	rows, err := s.pool.Query(ctx, `SELECT headword, text FROM word_origins WHERE headword = ANY ($1)`, headwords)
	if err != nil {
		return fmt.Errorf("list word origins: %w", err)
	}
	found, err := pgx.CollectRows(rows, pgx.RowToStructByPos[ImportOrigin])
	if err != nil {
		return fmt.Errorf("read word origins: %w", err)
	}
	texts := make(map[string]string, len(found))
	for _, origin := range found {
		texts[origin.Headword] = origin.Text
	}
	for i := range words {
		words[i].Origin = texts[words[i].Headword]
	}
	return nil
}

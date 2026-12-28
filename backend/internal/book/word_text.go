package book

import (
	"context"
	"errors"
	"fmt"

	"github.com/jackc/pgx/v5"
)

const (
	originTable    = "word_origins"
	usageNoteTable = "word_usage_notes"
)

type ImportWordText struct {
	Headword string `json:"headword"`
	Text     string `json:"text"`
}

func (t ImportWordText) validate() error {
	if t.Headword == "" || t.Text == "" {
		return errors.New("headword and text are required")
	}
	return nil
}

func importWordTexts(ctx context.Context, tx pgx.Tx, table string, texts []ImportWordText) error {
	if len(texts) == 0 {
		return nil
	}
	name := pgx.Identifier{table}
	if _, err := tx.Exec(ctx, `DELETE FROM `+name.Sanitize()); err != nil {
		return err
	}
	_, err := tx.CopyFrom(ctx, name, []string{"headword", "text"},
		pgx.CopyFromSlice(len(texts), func(i int) ([]any, error) {
			return []any{texts[i].Headword, texts[i].Text}, nil
		}))
	return err
}

func (s *Store) wordTexts(ctx context.Context, table string, words []Word) (map[string]string, error) {
	rows, err := s.pool.Query(ctx, `SELECT headword, text FROM `+pgx.Identifier{table}.Sanitize()+` WHERE headword = ANY ($1)`, headwordsOfWords(words))
	if err != nil {
		return nil, fmt.Errorf("list %s: %w", table, err)
	}
	found, err := pgx.CollectRows(rows, pgx.RowToStructByPos[ImportWordText])
	if err != nil {
		return nil, fmt.Errorf("read %s: %w", table, err)
	}
	texts := make(map[string]string, len(found))
	for _, text := range found {
		texts[text.Headword] = text.Text
	}
	return texts, nil
}

func (s *Store) addOrigins(ctx context.Context, words []Word) error {
	texts, err := s.wordTexts(ctx, originTable, words)
	if err != nil {
		return err
	}
	for i := range words {
		words[i].Origin = texts[words[i].Headword]
	}
	return nil
}

func (s *Store) addUsageNotes(ctx context.Context, words []Word) error {
	texts, err := s.wordTexts(ctx, usageNoteTable, words)
	if err != nil {
		return err
	}
	for i := range words {
		words[i].UsageNote = texts[words[i].Headword]
	}
	return nil
}

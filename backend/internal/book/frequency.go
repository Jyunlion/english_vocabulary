package book

import (
	"context"
	"errors"
	"fmt"
	"slices"

	"github.com/jackc/pgx/v5"
)

type ImportFrequency struct {
	Headword string `json:"headword"`
	Level    string `json:"level"`
}

var frequencyLevels = []string{"common", "rare"}

func (f ImportFrequency) validate() error {
	if f.Headword == "" || !slices.Contains(frequencyLevels, f.Level) {
		return errors.New("a headword and the level common or rare are required")
	}
	return nil
}

func importFrequencies(ctx context.Context, tx pgx.Tx, frequencies []ImportFrequency) error {
	if len(frequencies) == 0 {
		return nil
	}
	if _, err := tx.Exec(ctx, `DELETE FROM word_frequencies`); err != nil {
		return err
	}
	_, err := tx.CopyFrom(ctx, pgx.Identifier{"word_frequencies"}, []string{"headword", "level"},
		pgx.CopyFromSlice(len(frequencies), func(i int) ([]any, error) {
			return []any{frequencies[i].Headword, frequencies[i].Level}, nil
		}))
	return err
}

func (s *Store) addFrequencies(ctx context.Context, words []Word) error {
	headwords := make([]string, len(words))
	for i, word := range words {
		headwords[i] = word.Headword
	}
	rows, err := s.pool.Query(ctx, `SELECT headword, level FROM word_frequencies WHERE headword = ANY ($1)`, headwords)
	if err != nil {
		return fmt.Errorf("list word frequencies: %w", err)
	}
	found, err := pgx.CollectRows(rows, pgx.RowToStructByPos[ImportFrequency])
	if err != nil {
		return fmt.Errorf("read word frequencies: %w", err)
	}
	levels := make(map[string]string, len(found))
	for _, frequency := range found {
		levels[frequency.Headword] = frequency.Level
	}
	for i := range words {
		words[i].Frequency = levels[words[i].Headword]
	}
	return nil
}

package book

import (
	"context"
	"errors"
	"fmt"

	"github.com/jackc/pgx/v5"
)

type Affix struct {
	Affix       string      `json:"affix"`
	Variants    []string    `json:"variants"`
	Meaning     string      `json:"meaning"`
	Translation string      `json:"translation"`
	Sample      AffixSample `json:"sample"`
}

type AffixSample struct {
	Headword string  `json:"headword"`
	Parts    []Part  `json:"parts"`
	Senses   []Sense `json:"senses"`
}

func (a Affix) validate() error {
	if a.Affix == "" || a.Meaning == "" || a.Sample.Headword == "" || len(a.Sample.Senses) == 0 {
		return errors.New("affix, meaning and a sample word with senses are required")
	}
	return validateParts(a.Sample.Parts)
}

func importAffixes(ctx context.Context, tx pgx.Tx, affixes []Affix) error {
	if len(affixes) == 0 {
		return nil
	}
	if _, err := tx.Exec(ctx, `DELETE FROM affixes`); err != nil {
		return err
	}
	_, err := tx.CopyFrom(ctx, pgx.Identifier{"affixes"}, []string{"affix", "ordinal", "detail"},
		pgx.CopyFromSlice(len(affixes), func(i int) ([]any, error) {
			return []any{affixes[i].Affix, i, affixes[i]}, nil
		}))
	return err
}

func (s *Store) Affixes(ctx context.Context) ([]Affix, error) {
	rows, err := s.pool.Query(ctx, `SELECT detail FROM affixes ORDER BY ordinal`)
	if err != nil {
		return nil, fmt.Errorf("list affixes: %w", err)
	}
	return pgx.CollectRows(rows, pgx.RowTo[Affix])
}

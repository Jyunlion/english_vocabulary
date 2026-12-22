package book

import (
	"context"
	"errors"
	"fmt"

	"github.com/jackc/pgx/v5"
)

type Affix struct {
	Affix    string      `json:"affix"`
	Variants []string    `json:"variants"`
	Meaning  string      `json:"meaning"`
	Sample   AffixSample `json:"sample"`
}

type AffixSample struct {
	Headword string  `json:"headword"`
	Parts    []Part  `json:"parts"`
	Senses   []Sense `json:"senses"`
}

type ListedAffix struct {
	Affix
	SectionID *int64 `json:"sectionId"`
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

func (s *Store) Affixes(ctx context.Context) ([]ListedAffix, error) {
	rows, err := s.pool.Query(ctx, `
		SELECT detail, (SELECT id FROM sections WHERE sections.affix = affixes.affix ORDER BY part, id LIMIT 1)
		FROM affixes ORDER BY ordinal`)
	if err != nil {
		return nil, fmt.Errorf("list affixes: %w", err)
	}
	return pgx.CollectRows(rows, func(row pgx.CollectableRow) (listed ListedAffix, err error) {
		err = row.Scan(&listed.Affix, &listed.SectionID)
		return listed, err
	})
}

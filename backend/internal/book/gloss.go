package book

import (
	"context"
	"errors"
	"fmt"
	"slices"
	"strings"

	"github.com/jackc/pgx/v5"
)

type Gloss struct {
	Word    string `json:"word"`
	Meaning string `json:"meaning"`
}

func (g Gloss) validate() error {
	if g.Word == "" || g.Word != strings.ToLower(g.Word) || g.Meaning == "" {
		return errors.New("a lowercase word and its meaning are required")
	}
	return nil
}

func importGlosses(ctx context.Context, tx pgx.Tx, glosses []Gloss) error {
	if len(glosses) == 0 {
		return nil
	}
	if _, err := tx.Exec(ctx, `DELETE FROM glosses`); err != nil {
		return err
	}
	_, err := tx.CopyFrom(ctx, pgx.Identifier{"glosses"}, []string{"word", "meaning"},
		pgx.CopyFromSlice(len(glosses), func(i int) ([]any, error) {
			return []any{glosses[i].Word, glosses[i].Meaning}, nil
		}))
	return err
}

func (s *Store) Glosses(ctx context.Context) (map[string]string, error) {
	rows, err := s.pool.Query(ctx, `
		SELECT DISTINCT ON (word) word, meaning FROM (
			SELECT word, meaning, 0 AS source FROM glosses
			UNION ALL
			SELECT lower(headword), (
				SELECT string_agg(sense->>'meaning', '；') FROM jsonb_path_query(detail, '$.senses[*]') sense), 1
			FROM words
			UNION ALL
			SELECT lower(related->>'term'), related->>'meaning', 2
			FROM words, jsonb_path_query(detail, '$.related[*]') related
		) known WHERE meaning <> '' ORDER BY word, source`)
	if err != nil {
		return nil, fmt.Errorf("list glosses: %w", err)
	}
	found, err := pgx.CollectRows(rows, pgx.RowToStructByPos[Gloss])
	if err != nil {
		return nil, fmt.Errorf("read glosses: %w", err)
	}
	meanings := make(map[string]string, len(found))
	for _, gloss := range found {
		meanings[gloss.Word] = withoutRepeats(gloss.Meaning)
	}
	return meanings, nil
}

func withoutRepeats(meaning string) string {
	const separator = "；"
	parts := []string{}
	for part := range strings.SplitSeq(meaning, separator) {
		if !slices.Contains(parts, part) {
			parts = append(parts, part)
		}
	}
	return strings.Join(parts, separator)
}

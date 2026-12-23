package book

import (
	"context"
	"errors"
	"fmt"
	"maps"
	"regexp"
	"slices"
	"strings"

	"github.com/jackc/pgx/v5"
)

var plainWord = regexp.MustCompile(`[A-Za-z]+`)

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

func (s *Store) glossesFor(ctx context.Context, paragraphs []Paragraph) (map[string]string, error) {
	forms := map[string][]string{}
	for _, paragraph := range paragraphs {
		for _, word := range plainWord.FindAllString(withoutAddresses(paragraph.Text), -1) {
			lower := strings.ToLower(word)
			if _, seen := forms[lower]; !seen {
				forms[lower] = lookupForms(lower)
			}
		}
	}
	rows, err := s.pool.Query(ctx, `SELECT word, meaning FROM glosses WHERE word = ANY ($1)`, slices.Concat(slices.Collect(maps.Values(forms))...))
	if err != nil {
		return nil, fmt.Errorf("find glosses: %w", err)
	}
	known, err := pgx.CollectRows(rows, pgx.RowToStructByPos[Gloss])
	if err != nil {
		return nil, fmt.Errorf("read glosses: %w", err)
	}
	meanings := make(map[string]string, len(known))
	for _, gloss := range known {
		meanings[gloss.Word] = gloss.Meaning
	}
	found := map[string]string{}
	for word, candidates := range forms {
		for _, form := range candidates {
			if meaning, isKnown := meanings[form]; isKnown {
				found[word] = meaning
				break
			}
		}
	}
	return found, nil
}

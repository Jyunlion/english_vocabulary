package book

import (
	"cmp"
	"context"
	"fmt"
	"slices"
	"strings"
	"unicode"

	"github.com/jackc/pgx/v5"
)

const (
	fewestSharedCharacters = 2
	fillerCharacters       = "的地得了著"
)

type meaningOf struct {
	ID       int64
	Headword string
	Meanings []string
}

func (s *Store) similarMeanings(ctx context.Context, text string) ([]int64, error) {
	rows, err := s.pool.Query(ctx, `
		SELECT id, headword, ARRAY(SELECT meaning #>> '{}' FROM jsonb_path_query(detail, '$.senses[*].meaning') meaning)
		FROM words`)
	if err != nil {
		return nil, fmt.Errorf("list meanings: %w", err)
	}
	words, err := pgx.CollectRows(rows, pgx.RowToStructByPos[meaningOf])
	if err != nil {
		return nil, fmt.Errorf("read meanings: %w", err)
	}
	return closestMeanings(words, text), nil
}

func chineseCharacters(text string) map[rune]bool {
	characters := map[rune]bool{}
	for _, character := range text {
		if unicode.Is(unicode.Han, character) && !strings.ContainsRune(fillerCharacters, character) {
			characters[character] = true
		}
	}
	return characters
}

func closestMeanings(words []meaningOf, text string) []int64 {
	typed := chineseCharacters(text)
	type match struct {
		meaningOf
		shared, extra int
	}
	matches := []match{}
	for _, word := range words {
		best := match{meaningOf: word}
		for _, meaning := range word.Meanings {
			characters := chineseCharacters(meaning)
			shared := 0
			for character := range typed {
				if characters[character] {
					shared++
				}
			}
			if extra := len(characters) - shared; shared > best.shared || shared == best.shared && extra < best.extra {
				best.shared, best.extra = shared, extra
			}
		}
		if best.shared >= fewestSharedCharacters && best.shared*2 >= len(typed) {
			matches = append(matches, best)
		}
	}
	slices.SortFunc(matches, func(a, b match) int {
		return cmp.Or(cmp.Compare(b.shared, a.shared), cmp.Compare(a.extra, b.extra), cmp.Compare(a.Headword, b.Headword), cmp.Compare(a.ID, b.ID))
	})
	ids := []int64{}
	for _, m := range matches[:min(len(matches), mostSimilarSuggested)] {
		ids = append(ids, m.ID)
	}
	return ids
}

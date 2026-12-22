package book

import (
	"cmp"
	"context"
	"fmt"
	"math"
	"slices"
	"strings"

	"github.com/jackc/pgx/v5"
)

const (
	minSimilarLength     = 4
	twoTyposLength       = 7
	mostSimilarSuggested = 5
	sharedOpening        = 3
)

type spelling struct {
	ID       int64
	Headword string
	Related  []string
}

func (s spelling) recognizableForms() []string {
	headword := strings.ToLower(s.Headword)
	forms := []string{headword}
	for _, related := range s.Related {
		if term := strings.ToLower(related); strings.HasPrefix(term, headword[:min(len(headword), sharedOpening)]) {
			forms = append(forms, term)
		}
	}
	return forms
}

func (s *Store) Similar(ctx context.Context, text string) ([]int64, error) {
	typed := strings.ToLower(text)
	allowed := allowedTypos(typed)
	if allowed == 0 {
		return nil, nil
	}
	rows, err := s.pool.Query(ctx, `
		SELECT id, headword, ARRAY(SELECT term #>> '{}' FROM jsonb_path_query(detail, '$.related[*] ? (@.relation == "derivative").term') term)
		FROM words`)
	if err != nil {
		return nil, fmt.Errorf("list spellings: %w", err)
	}
	spellings, err := pgx.CollectRows(rows, pgx.RowToStructByPos[spelling])
	if err != nil {
		return nil, fmt.Errorf("read spellings: %w", err)
	}
	return closest(spellings, typed, allowed), nil
}

func allowedTypos(typed string) int {
	for _, letter := range typed {
		if (letter < 'a' || letter > 'z') && letter != ' ' && letter != '-' {
			return 0
		}
	}
	switch {
	case len(typed) < minSimilarLength:
		return 0
	case len(typed) < twoTyposLength:
		return 1
	default:
		return 2
	}
}

func closest(spellings []spelling, typed string, allowed int) []int64 {
	type match struct {
		spelling
		typos int
	}
	matches := []match{}
	for _, candidate := range spellings {
		fewest := math.MaxInt
		for _, term := range candidate.recognizableForms() {
			fewest = min(fewest, typosBetween(typed, term))
		}
		if fewest <= allowed {
			matches = append(matches, match{candidate, fewest})
		}
	}
	slices.SortFunc(matches, func(a, b match) int {
		return cmp.Or(cmp.Compare(a.typos, b.typos), cmp.Compare(a.Headword, b.Headword), cmp.Compare(a.ID, b.ID))
	})
	ids := []int64{}
	for _, m := range matches[:min(len(matches), mostSimilarSuggested)] {
		ids = append(ids, m.ID)
	}
	return ids
}

func typosBetween(a, b string) int {
	from, to := []rune(a), []rune(b)
	var beforePrevious []int
	previous := make([]int, len(to)+1)
	for j := range previous {
		previous[j] = j
	}
	for i := range from {
		current := make([]int, len(to)+1)
		current[0] = i + 1
		for j := range to {
			replaced := previous[j]
			if from[i] != to[j] {
				replaced++
			}
			current[j+1] = min(replaced, previous[j+1]+1, current[j]+1)
			if i > 0 && j > 0 && from[i] == to[j-1] && from[i-1] == to[j] {
				current[j+1] = min(current[j+1], beforePrevious[j-1]+1)
			}
		}
		beforePrevious, previous = previous, current
	}
	return previous[len(to)]
}

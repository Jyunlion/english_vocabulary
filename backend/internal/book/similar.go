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
	if _, _, isPlace := placeIn(text); isPlace {
		return nil, nil
	}
	if len(chineseCharacters(text)) > 0 {
		return s.similarMeanings(ctx, text)
	}
	typed := strings.ToLower(text)
	allowed := allowedTypos(typed)
	if allowed == 0 {
		return nil, nil
	}
	spellings, err := s.spellings(ctx)
	if err != nil {
		return nil, err
	}
	return closest(spellings, typed, allowed), nil
}

func (s *Store) Lookalikes(ctx context.Context, wordID int64) ([]int64, error) {
	spellings, err := s.spellings(ctx)
	if err != nil {
		return nil, err
	}
	index := slices.IndexFunc(spellings, func(candidate spelling) bool { return candidate.ID == wordID })
	if index < 0 {
		return nil, ErrNotFound
	}
	return lookalikes(spellings, spellings[index]), nil
}

func (s *Store) LookalikePairs(ctx context.Context, wordIDs, among []int64, limit int) ([][2]int64, error) {
	spellings, err := s.spellings(ctx)
	if err != nil {
		return nil, err
	}
	candidates := make(map[int64]bool, len(among))
	for _, id := range among {
		candidates[id] = true
	}
	spellings = slices.DeleteFunc(spellings, func(word spelling) bool { return !candidates[word.ID] })
	return lookalikePairs(spellings, wordIDs, limit), nil
}

func lookalikePairs(spellings []spelling, wordIDs []int64, limit int) [][2]int64 {
	pairs := [][2]int64{}
	paired := map[int64]bool{}
	for _, id := range wordIDs {
		index := slices.IndexFunc(spellings, func(word spelling) bool { return word.ID == id })
		if index < 0 || paired[id] {
			continue
		}
		found := lookalikes(spellings, spellings[index])
		next := slices.IndexFunc(found, func(other int64) bool { return !paired[other] })
		if next < 0 {
			continue
		}
		pairs = append(pairs, [2]int64{id, found[next]})
		paired[id], paired[found[next]] = true, true
		if len(pairs) == limit {
			break
		}
	}
	return pairs
}

func (s *Store) spellings(ctx context.Context) ([]spelling, error) {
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
	return spellings, nil
}

func lookalikes(spellings []spelling, word spelling) []int64 {
	others := []spelling{}
	seen := map[string]bool{}
	allowed := allowedTypos(strings.ToLower(word.Headword))
	for _, other := range spellings {
		headword := strings.ToLower(other.Headword)
		if abs(len(headword)-len(word.Headword)) > allowed || seen[headword] || word.isFormOf(other) || other.isFormOf(word) || len(headword) < minSimilarLength {
			continue
		}
		if min(len(headword), len(word.Headword)) < twoTyposLength && typosBetween(headword, strings.ToLower(word.Headword)) > 1 {
			continue
		}
		seen[headword] = true
		others = append(others, spelling{ID: other.ID, Headword: other.Headword})
	}
	return closest(others, strings.ToLower(word.Headword), allowed)
}

func abs(n int) int {
	return max(n, -n)
}

func (s spelling) isFormOf(base spelling) bool {
	form, stem := strings.ToLower(s.Headword), strings.ToLower(base.Headword)
	return strings.HasPrefix(form, stem[:len(stem)-1]) || slices.ContainsFunc(base.Related, func(term string) bool { return strings.EqualFold(term, form) })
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

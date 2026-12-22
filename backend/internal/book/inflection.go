package book

import (
	"context"
	"fmt"
	"strings"

	"github.com/jackc/pgx/v5"
)

const minBaseLength = 3

var inflections = []struct {
	ending string
	bases  []string
}{
	{"ies", []string{"y"}},
	{"ied", []string{"y"}},
	{"es", []string{"", "e"}},
	{"s", []string{""}},
	{"ed", []string{"", "e"}},
	{"ing", []string{"", "e"}},
	{"ily", []string{"y"}},
	{"ly", []string{"", "le"}},
}

func (s *Store) Uninflected(ctx context.Context, text string, limit int) ([]int64, error) {
	bases := baseForms(strings.ToLower(text))
	if len(bases) == 0 {
		return nil, nil
	}
	rows, err := s.pool.Query(ctx, `
		SELECT id FROM words
		WHERE lower(headword) = ANY ($1) OR EXISTS (
			SELECT 1 FROM jsonb_path_query(detail, '$.related[*].term') term WHERE lower(term #>> '{}') = ANY ($1))
		ORDER BY lower(headword) = ANY ($1) DESC, headword, id
		LIMIT $2`, bases, limit)
	if err != nil {
		return nil, fmt.Errorf("search base forms: %w", err)
	}
	return pgx.CollectRows(rows, pgx.RowTo[int64])
}

func baseForms(word string) []string {
	var forms []string
	for _, inflection := range inflections {
		stem, found := strings.CutSuffix(word, inflection.ending)
		if !found || len(stem) < minBaseLength {
			continue
		}
		for _, base := range inflection.bases {
			forms = append(forms, stem+base)
		}
		if last := len(stem) - 1; stem[last] == stem[last-1] {
			forms = append(forms, stem[:last])
		}
	}
	return forms
}

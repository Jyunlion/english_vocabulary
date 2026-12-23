package book

import (
	"context"
	"fmt"
	"maps"
	"slices"
	"strings"

	"github.com/jackc/pgx/v5"
)

type RelatedTerm struct {
	Term   string
	WordID int64
}

type Size struct {
	Headwords   int `json:"headwords"`
	Derivatives int `json:"derivatives"`
	Synonyms    int `json:"synonyms"`
}

const relatedTerms = `
	WITH headwords AS (SELECT DISTINCT lower(headword) AS term FROM words),
	related AS (
		SELECT words.id AS word_id, item->>'term' AS term, item->>'relation' = 'derivative' AS is_derivative,
		       coalesce(item->>'meaning', '') <> '' OR lower(item->>'term') IN (SELECT word FROM glosses) AS has_meaning
		FROM words CROSS JOIN LATERAL jsonb_path_query(detail, '$.related[*]') item
		WHERE lower(item->>'term') NOT IN (SELECT term FROM headwords)
	)`

func (s *Store) RelatedTerms(ctx context.Context) ([]RelatedTerm, error) {
	rows, err := s.pool.Query(ctx, relatedTerms+`
		SELECT DISTINCT term, word_id FROM related WHERE has_meaning ORDER BY word_id, term`)
	if err != nil {
		return nil, fmt.Errorf("list related terms: %w", err)
	}
	return pgx.CollectRows(rows, pgx.RowToStructByPos[RelatedTerm])
}

func (s *Store) Size(ctx context.Context) (Size, error) {
	var size Size
	err := s.pool.QueryRow(ctx, relatedTerms+`,
		terms AS (SELECT lower(term), bool_or(is_derivative) AS is_derivative FROM related GROUP BY lower(term))
		SELECT (SELECT count(*) FROM headwords),
		       count(*) FILTER (WHERE is_derivative),
		       count(*) FILTER (WHERE NOT is_derivative)
		FROM terms`).Scan(&size.Headwords, &size.Derivatives, &size.Synonyms)
	if err != nil {
		return Size{}, fmt.Errorf("count the words of the book: %w", err)
	}
	return size, nil
}

func (s *Store) addRelatedMeanings(ctx context.Context, words []Word) error {
	missing := map[string][]*Related{}
	for i := range words {
		for j := range words[i].Related {
			if related := &words[i].Related[j]; related.Meaning == "" {
				term := strings.ToLower(related.Term)
				missing[term] = append(missing[term], related)
			}
		}
	}
	if len(missing) == 0 {
		return nil
	}
	rows, err := s.pool.Query(ctx, `SELECT word, meaning FROM glosses WHERE word = ANY ($1)`, slices.Collect(maps.Keys(missing)))
	if err != nil {
		return fmt.Errorf("list meanings of related terms: %w", err)
	}
	glosses, err := pgx.CollectRows(rows, pgx.RowToStructByPos[Gloss])
	if err != nil {
		return fmt.Errorf("read meanings of related terms: %w", err)
	}
	for _, gloss := range glosses {
		for _, related := range missing[gloss.Word] {
			related.Meaning = gloss.Meaning
		}
	}
	return nil
}

package book

import (
	"context"
	"fmt"

	"github.com/jackc/pgx/v5"
)

type Derivative struct {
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
		SELECT words.id AS word_id, item->>'term' AS term, item->>'relation' = 'derivative' AND coalesce(item->>'meaning', '') <> '' AS is_derivative
		FROM words CROSS JOIN LATERAL jsonb_path_query(detail, '$.related[*]') item
		WHERE lower(item->>'term') NOT IN (SELECT term FROM headwords)
	)`

func (s *Store) Derivatives(ctx context.Context) ([]Derivative, error) {
	rows, err := s.pool.Query(ctx, relatedTerms+`
		SELECT DISTINCT term, word_id FROM related WHERE is_derivative ORDER BY word_id, term`)
	if err != nil {
		return nil, fmt.Errorf("list derivatives: %w", err)
	}
	return pgx.CollectRows(rows, pgx.RowToStructByPos[Derivative])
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

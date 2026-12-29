package book

import (
	"context"
	"fmt"
	"strings"

	"github.com/jackc/pgx/v5"
)

const mostUsingParagraphs = 4

type UsingParagraph struct {
	ReadingID   int64  `json:"readingId"`
	Title       string `json:"title"`
	Text        string `json:"text"`
	Translation string `json:"translation"`
}

func (s *Store) ParagraphsUsing(ctx context.Context, forms []string) ([]UsingParagraph, error) {
	rows, err := s.pool.Query(ctx, `
		SELECT readings.id, readings.title, used.text, used.translation
		FROM readings, LATERAL (
			SELECT paragraph->>'text' AS text, coalesce(paragraph->>'translation', '') AS translation
			FROM jsonb_array_elements(paragraphs) WITH ORDINALITY AS listed (paragraph, place)
			WHERE paragraph->>'text' ~* $1
			ORDER BY place LIMIT 1
		) AS used
		WHERE finished_at IS NOT NULL OR right(readings.translation, length($2)) <> $2
		ORDER BY is_own DESC, finished_at IS NULL, page, id LIMIT $3`, wholeWords(forms), serialEnding, mostUsingParagraphs)
	if err != nil {
		return nil, fmt.Errorf("list paragraphs using a word: %w", err)
	}
	found, err := pgx.CollectRows(rows, pgx.RowToStructByPos[UsingParagraph])
	if err != nil {
		return nil, fmt.Errorf("read paragraphs using a word: %w", err)
	}
	return found, nil
}

func wholeWords(forms []string) string {
	return `(?<![A-Za-z])(` + strings.Join(forms, "|") + `)(?![A-Za-z])`
}

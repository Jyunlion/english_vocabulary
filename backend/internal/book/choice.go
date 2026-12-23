package book

import (
	"context"
	"fmt"

	"github.com/jackc/pgx/v5"
)

type Explained struct {
	WordID       int64
	Term         string
	PartOfSpeech string
	Meaning      string
}

func (s *Store) Explained(ctx context.Context) ([]Explained, error) {
	rows, err := s.pool.Query(ctx, `
		WITH main AS (
			SELECT id, headword, detail, coalesce(detail->'senses'->0->>'partOfSpeech', '') AS part_of_speech,
			       (SELECT string_agg(DISTINCT sense->>'meaning', '；') FROM jsonb_path_query(detail, '$.senses[*]') sense) AS meaning
			FROM words
		)
		SELECT id, headword, part_of_speech, meaning FROM main WHERE meaning <> ''
		UNION ALL
		SELECT id, item->>'term', coalesce(nullif(item->>'partOfSpeech', ''), part_of_speech), coalesce(nullif(item->>'meaning', ''), glosses.meaning)
		FROM main CROSS JOIN LATERAL jsonb_path_query(detail, '$.related[*]') item
		LEFT JOIN glosses ON glosses.word = lower(item->>'term')
		WHERE coalesce(nullif(item->>'meaning', ''), glosses.meaning) <> ''`)
	if err != nil {
		return nil, fmt.Errorf("list explained terms: %w", err)
	}
	return pgx.CollectRows(rows, pgx.RowToStructByPos[Explained])
}

package study

import (
	"context"
	"fmt"

	"github.com/jackc/pgx/v5"
)

type Family struct {
	Root    string         `json:"root"`
	Meaning string         `json:"meaning"`
	Words   []FamilyMember `json:"words"`
}

type FamilyMember struct {
	Headword string `json:"headword"`
	Meaning  string `json:"meaning"`
	Learned  bool   `json:"learned"`
}

func (s *Service) Families(ctx context.Context, wordID int64) ([]Family, error) {
	return s.store.families(ctx, wordID)
}

type rootSpellings struct {
	Form      string
	Meaning   string
	Spellings []string
}

func (s *Store) families(ctx context.Context, wordID int64) ([]Family, error) {
	rows, err := s.pool.Query(ctx, `
		SELECT part->>'form', part->>'meaning', ARRAY(
			SELECT part->>'form' UNION
			SELECT unnest(affix || variants) FROM sections
			WHERE sections.part IN (2, 4) AND root.part->>'form' = ANY (affix || variants)
		)
		FROM words, jsonb_path_query(detail, '$.parts[*] ? (@.kind == "root")') WITH ORDINALITY root(part, position)
		WHERE id = $1 ORDER BY position`, wordID)
	if err != nil {
		return nil, fmt.Errorf("list roots of word %d: %w", wordID, err)
	}
	roots, err := pgx.CollectRows(rows, pgx.RowToStructByPos[rootSpellings])
	if err != nil {
		return nil, fmt.Errorf("read roots of word %d: %w", wordID, err)
	}
	families := []Family{}
	for _, root := range roots {
		members, err := s.familyMembers(ctx, wordID, root.Spellings)
		if err != nil {
			return nil, err
		}
		if len(members) > 0 {
			families = append(families, Family{Root: root.Form, Meaning: root.Meaning, Words: members})
		}
	}
	return families, nil
}

func (s *Store) familyMembers(ctx context.Context, wordID int64, spellings []string) ([]FamilyMember, error) {
	rows, err := s.pool.Query(ctx, `
		SELECT headword, meaning, learned FROM (
			SELECT DISTINCT ON (lower(headword))
			       words.id, page, headword, detail->'senses'->0->>'meaning' AS meaning, last_reviewed_on IS NOT NULL AS learned
			FROM words LEFT JOIN cards ON word_id = words.id
			WHERE EXISTS (
				SELECT 1 FROM jsonb_path_query(detail, '$.parts[*] ? (@.kind == "root")') part
				WHERE part->>'form' = ANY ($2)
			) AND lower(headword) <> (SELECT lower(headword) FROM words WHERE id = $1)
			ORDER BY lower(headword), last_reviewed_on IS NULL, page
		) members ORDER BY learned DESC, page, id`, wordID, spellings)
	if err != nil {
		return nil, fmt.Errorf("list family of word %d: %w", wordID, err)
	}
	return pgx.CollectRows(rows, pgx.RowToStructByPos[FamilyMember])
}

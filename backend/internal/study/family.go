package study

import (
	"context"
	"errors"
	"fmt"
	"slices"

	"github.com/jackc/pgx/v5"

	"github.com/Jyunlion/english_vocabulary/backend/internal/book"
	"github.com/Jyunlion/english_vocabulary/backend/internal/concurrent"
)

type Family struct {
	Form        string         `json:"form"`
	Kind        string         `json:"kind"`
	Meaning     string         `json:"meaning"`
	Translation string         `json:"translation"`
	Words       []FamilyMember `json:"words"`
}

type FamilyMember struct {
	ID       int64  `json:"id"`
	Headword string `json:"headword"`
	Meaning  string `json:"meaning"`
	Learned  bool   `json:"learned"`
}

type RelatedWords struct {
	Families   []Family       `json:"families"`
	Lookalikes []FamilyMember `json:"lookalikes"`
	Paired     []FamilyMember `json:"paired"`
}

func (s *Service) RelatedWords(ctx context.Context, wordID int64) (RelatedWords, error) {
	var families []Family
	var lookalikes []int64
	var pairs [][2]int64
	err := concurrent.Run(ctx,
		concurrent.IntoWith(&families, s.store.families, wordID),
		concurrent.IntoWith(&lookalikes, s.book.Lookalikes, wordID),
		concurrent.Into(&pairs, s.store.pairs))
	if errors.Is(err, book.ErrNotFound) {
		return RelatedWords{}, ErrNotFound
	}
	if err != nil {
		return RelatedWords{}, err
	}
	partners := partnersOf(wordID, pairs)
	lookalikes = slices.DeleteFunc(lookalikes, func(id int64) bool { return slices.Contains(partners, id) })
	related := RelatedWords{Families: families}
	err = concurrent.Run(ctx,
		concurrent.IntoWith(&related.Paired, s.store.members, partners),
		concurrent.IntoWith(&related.Lookalikes, s.store.members, lookalikes))
	return related, err
}

func (s *Store) members(ctx context.Context, ids []int64) ([]FamilyMember, error) {
	rows, err := s.pool.Query(ctx, `
		SELECT id, headword, detail->'senses'->0->>'meaning', last_reviewed_on IS NOT NULL
		FROM words LEFT JOIN cards ON word_id = id WHERE id = ANY ($1)
		ORDER BY array_position($1, id)`, ids)
	if err != nil {
		return nil, fmt.Errorf("list words by id: %w", err)
	}
	return pgx.CollectRows(rows, pgx.RowToStructByPos[FamilyMember])
}

type wordPart struct {
	Form        string
	Meaning     string
	Translation string
	Kind        string
	Spellings   []string
	Meanings    []string
	Sections    []int64
}

func (s *Store) families(ctx context.Context, wordID int64) ([]Family, error) {
	rows, err := s.pool.Query(ctx, `
		WITH parts AS (
			SELECT position, trim(part->>'form', '-') AS form, part->>'meaning' AS meaning,
			       COALESCE(part->>'translation', '') AS translation, part->>'kind' AS kind
			FROM words, jsonb_path_query(detail, '$.parts[*] ? (@.kind != "suffix")') WITH ORDINALITY found(part, position)
			WHERE id = $1
		)
		SELECT form, meaning, translation, kind,
		       ARRAY(SELECT form UNION SELECT trim(unnest(affix || variants), '-') FROM sections WHERE sections.id = ANY (matching)),
		       ARRAY(SELECT unnest(string_to_array(meaning, ', ')) UNION
		             SELECT unnest(string_to_array(sections.meaning, ', ')) FROM sections WHERE sections.id = ANY (matching)),
		       matching
		FROM parts, LATERAL (SELECT ARRAY(
			SELECT id FROM sections
			WHERE part = ANY (CASE kind WHEN 'prefix' THEN ARRAY[1, 3] ELSE ARRAY[2, 4] END)
			  AND '-' || form || '-' = ANY (SELECT '-' || trim(unnest(affix || variants), '-') || '-')
			  AND string_to_array(sections.meaning, ', ') && string_to_array(parts.meaning, ', ')
		) AS matching) found
		ORDER BY position`, wordID)
	if err != nil {
		return nil, fmt.Errorf("list parts of word %d: %w", wordID, err)
	}
	parts, err := pgx.CollectRows(rows, pgx.RowToStructByPos[wordPart])
	if err != nil {
		return nil, fmt.Errorf("read parts of word %d: %w", wordID, err)
	}
	found := make([][]FamilyMember, len(parts))
	searches := make([]concurrent.Task, len(parts))
	for i, part := range parts {
		searches[i] = concurrent.Into(&found[i], func(ctx context.Context) ([]FamilyMember, error) {
			return s.familyMembers(ctx, wordID, part)
		})
	}
	if err := concurrent.Run(ctx, searches...); err != nil {
		return nil, err
	}
	families := []Family{}
	for i, part := range parts {
		if members := found[i]; len(members) > 0 {
			families = append(families, Family{Form: part.Form, Kind: part.Kind, Meaning: part.Meaning, Translation: part.Translation, Words: members})
		}
	}
	return families, nil
}

func (s *Store) familyMembers(ctx context.Context, wordID int64, part wordPart) ([]FamilyMember, error) {
	rows, err := s.pool.Query(ctx, `
		SELECT id, headword, meaning, learned FROM (
			SELECT DISTINCT ON (lower(headword))
			       words.id, page, headword, detail->'senses'->0->>'meaning' AS meaning, last_reviewed_on IS NOT NULL AS learned
			FROM words LEFT JOIN cards ON word_id = words.id
			WHERE EXISTS (
				SELECT 1 FROM jsonb_path_query(detail, '$.parts[*]') part
				WHERE part->>'kind' = $2 AND trim(part->>'form', '-') = ANY ($3) AND string_to_array(part->>'meaning', ', ') && $4
			) AND ($2 = 'root' OR section_id = ANY ($5))
			  AND lower(headword) <> (SELECT lower(headword) FROM words WHERE id = $1)
			ORDER BY lower(headword), last_reviewed_on IS NULL, page
		) members ORDER BY learned DESC, page, id`, wordID, part.Kind, part.Spellings, part.Meanings, part.Sections)
	if err != nil {
		return nil, fmt.Errorf("list family of word %d: %w", wordID, err)
	}
	return pgx.CollectRows(rows, pgx.RowToStructByPos[FamilyMember])
}

package book

import (
	"context"
	"errors"
	"fmt"

	"github.com/jackc/pgx/v5"
)

const (
	fewestMixedUp = 2
	mostMixedUp   = 4
)

type MixUp struct {
	Tip    string        `json:"tip"`
	Others []MixedUpWord `json:"others"`
}

type MixedUpWord struct {
	Headword string  `json:"headword"`
	Meaning  string  `json:"meaning"`
	WordIDs  []int64 `json:"-"`
}

type ImportMixUp struct {
	Headwords []string `json:"headwords"`
	Tip       string   `json:"tip"`
}

func (m ImportMixUp) validate() error {
	if len(m.Headwords) < fewestMixedUp || len(m.Headwords) > mostMixedUp {
		return fmt.Errorf("%d to %d headwords are required", fewestMixedUp, mostMixedUp)
	}
	seen := map[string]bool{}
	for _, headword := range m.Headwords {
		if headword == "" || seen[headword] {
			return errors.New("headwords must be different")
		}
		seen[headword] = true
	}
	if m.Tip == "" {
		return errors.New("tip is required")
	}
	return nil
}

func importMixUps(ctx context.Context, tx pgx.Tx, mixUps []ImportMixUp) error {
	if len(mixUps) == 0 {
		return nil
	}
	if _, err := tx.Exec(ctx, `DELETE FROM mix_ups`); err != nil {
		return err
	}
	rows := [][]any{}
	for number, mixUp := range mixUps {
		for _, headword := range mixUp.Headwords {
			rows = append(rows, []any{number, headword, mixUp.Tip})
		}
	}
	_, err := tx.CopyFrom(ctx, pgx.Identifier{"mix_ups"}, []string{"group_number", "headword", "tip"}, pgx.CopyFromRows(rows))
	return err
}

func (s *Store) addMixUps(ctx context.Context, words []Word) error {
	headwords := make([]string, len(words))
	for i, word := range words {
		headwords[i] = word.Headword
	}
	rows, err := s.pool.Query(ctx, `
		SELECT own.headword, own.group_number, own.tip, other.headword,
			(SELECT string_agg(DISTINCT sense->>'meaning', '；') FROM words, jsonb_path_query(words.detail, '$.senses[*]') sense WHERE words.headword = other.headword),
			ARRAY(SELECT id FROM words WHERE words.headword = other.headword)
		FROM mix_ups own
		JOIN mix_ups other ON other.group_number = own.group_number AND other.headword <> own.headword
		WHERE own.headword = ANY ($1) AND EXISTS (SELECT 1 FROM words WHERE words.headword = other.headword)
		ORDER BY own.headword, own.group_number, other.headword`, headwords)
	if err != nil {
		return fmt.Errorf("list mix-ups: %w", err)
	}
	found := map[string][]MixUp{}
	var headword, tip, latestHeadword string
	var number, latestNumber int
	var other MixedUpWord
	_, err = pgx.ForEachRow(rows, []any{&headword, &number, &tip, &other.Headword, &other.Meaning, &other.WordIDs}, func() error {
		if headword != latestHeadword || number != latestNumber {
			found[headword] = append(found[headword], MixUp{Tip: tip})
			latestHeadword, latestNumber = headword, number
		}
		latest := &found[headword][len(found[headword])-1]
		latest.Others = append(latest.Others, other)
		return nil
	})
	if err != nil {
		return fmt.Errorf("read mix-ups: %w", err)
	}
	for i := range words {
		words[i].MixUps = found[words[i].Headword]
	}
	return nil
}

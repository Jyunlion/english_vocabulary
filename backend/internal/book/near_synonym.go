package book

import (
	"context"
	"errors"
	"fmt"
	"slices"
	"strings"

	"github.com/jackc/pgx/v5"
)

const (
	fewestNearSynonyms = 2
	mostNearSynonyms   = 4
)

type NearSynonymUse struct {
	NearSynonymSentence
	Difference string               `json:"difference"`
	Again      *NearSynonymSentence `json:"again,omitempty"`
}

type NearSynonymSentence struct {
	Text        string   `json:"text"`
	Translation string   `json:"translation"`
	Focus       []string `json:"focus"`
}

type NearSynonym struct {
	NearSynonymUse
	Others []OtherNearSynonym `json:"others"`
}

type OtherNearSynonym struct {
	Headword   string `json:"headword"`
	Meaning    string `json:"meaning"`
	Difference string `json:"difference"`
}

type ImportNearSynonym struct {
	Headword string `json:"headword"`
	NearSynonymUse
}

type ImportNearSynonyms struct {
	Words []ImportNearSynonym `json:"words"`
}

func (g ImportNearSynonyms) validate() error {
	if len(g.Words) < fewestNearSynonyms || len(g.Words) > mostNearSynonyms {
		return fmt.Errorf("%d to %d words are required", fewestNearSynonyms, mostNearSynonyms)
	}
	for _, word := range g.Words {
		if word.hasSentence() != g.Words[0].hasSentence() {
			return errors.New("every word or none needs a sentence")
		}
		if err := word.validate(); err != nil {
			return fmt.Errorf("word %q: %w", word.Headword, err)
		}
	}
	return nil
}

func (u NearSynonymUse) hasSentence() bool {
	return u.Text != ""
}

func (s ImportNearSynonym) validate() error {
	if s.Headword == "" || s.Difference == "" {
		return errors.New("headword and difference are required")
	}
	if !s.hasSentence() {
		if s.Translation != "" || len(s.Focus) > 0 || s.Again != nil {
			return errors.New("text is required")
		}
		return nil
	}
	if s.Again != nil {
		if err := s.Again.validate(s.Headword); err != nil {
			return fmt.Errorf("again: %w", err)
		}
	}
	return s.NearSynonymSentence.validate(s.Headword)
}

func (s NearSynonymSentence) validate(headword string) error {
	if len(s.Focus) != 1 || !strings.EqualFold(s.Focus[0], headword) {
		return errors.New("the headword must be the only focus")
	}
	return validateText(s.Text, s.Translation, s.Focus)
}

func importNearSynonyms(ctx context.Context, tx pgx.Tx, groups []ImportNearSynonyms) error {
	if len(groups) == 0 {
		return nil
	}
	if _, err := tx.Exec(ctx, `DELETE FROM near_synonyms`); err != nil {
		return err
	}
	rows := [][]any{}
	for number, group := range groups {
		for _, word := range group.Words {
			rows = append(rows, []any{word.Headword, number, word.NearSynonymUse})
		}
	}
	_, err := tx.CopyFrom(ctx, pgx.Identifier{"near_synonyms"}, []string{"headword", "group_number", "detail"}, pgx.CopyFromRows(rows))
	return err
}

func (s *Store) addNearSynonyms(ctx context.Context, words []Word) error {
	headwords := make([]string, len(words))
	for i, word := range words {
		headwords[i] = word.Headword
	}
	rows, err := s.pool.Query(ctx, `
		WITH meanings AS (
			SELECT headword, string_agg(sense->>'meaning', '；') AS meaning
			FROM words JOIN near_synonyms USING (headword), jsonb_path_query(words.detail, '$.senses[*]') sense
			GROUP BY headword
		)
		SELECT own.headword, own.detail, other.headword, coalesce(meaning, ''), other.detail->>'difference'
		FROM near_synonyms own
		JOIN near_synonyms other ON other.group_number = own.group_number AND other.headword <> own.headword
		LEFT JOIN meanings ON meanings.headword = other.headword
		WHERE own.headword = ANY ($1)
		ORDER BY other.headword`, headwords)
	if err != nil {
		return fmt.Errorf("list near synonyms: %w", err)
	}
	found := map[string]*NearSynonym{}
	var headword string
	var use NearSynonymUse
	var other OtherNearSynonym
	_, err = pgx.ForEachRow(rows, []any{&headword, &use, &other.Headword, &other.Meaning, &other.Difference}, func() error {
		if found[headword] == nil {
			found[headword] = &NearSynonym{NearSynonymUse: use}
		}
		found[headword].Others = append(found[headword].Others, other)
		return nil
	})
	if err != nil {
		return fmt.Errorf("read near synonyms: %w", err)
	}
	for i := range words {
		words[i].NearSynonym = found[words[i].Headword]
	}
	return nil
}

func (s *Store) NearSynonymsAmong(ctx context.Context, wordIDs []int64, limit int) ([]int64, error) {
	rows, err := s.pool.Query(ctx, `
		SELECT id, group_number, headword FROM words JOIN near_synonyms USING (headword)
		WHERE id = ANY ($1) AND near_synonyms.detail->>'text' <> '' ORDER BY array_position($1, id)`, wordIDs)
	if err != nil {
		return nil, fmt.Errorf("list words with near synonyms: %w", err)
	}
	members := map[int][]int64{}
	numbers := []int{}
	listed := map[string]bool{}
	var id int64
	var number int
	var headword string
	_, err = pgx.ForEachRow(rows, []any{&id, &number, &headword}, func() error {
		if listed[headword] {
			return nil
		}
		listed[headword] = true
		if members[number] == nil {
			numbers = append(numbers, number)
		}
		members[number] = append(members[number], id)
		return nil
	})
	if err != nil {
		return nil, fmt.Errorf("read words with near synonyms: %w", err)
	}
	numbers = slices.DeleteFunc(numbers, func(number int) bool { return len(members[number]) < fewestNearSynonyms })
	ids := []int64{}
	for _, number := range numbers[:min(len(numbers), limit)] {
		ids = append(ids, members[number]...)
	}
	return ids, nil
}

package book

import (
	"context"
	"fmt"
	"regexp"
	"strings"
	"unicode/utf8"

	"github.com/jackc/pgx/v5"
)

const (
	mostPassages         = 60
	shortestPassageQuery = 2
)

var chineseSentence = regexp.MustCompile(`[^。！？]+[。！？]*[」』）]*`)

type Passage struct {
	ReadingID   int64  `json:"readingId"`
	Text        string `json:"text"`
	Translation string `json:"translation"`
}

func (s *Store) Passages(ctx context.Context, text string) ([]Passage, error) {
	passages := []Passage{}
	if utf8.RuneCountInString(text) < shortestPassageQuery {
		return passages, nil
	}
	if _, _, isPlace := placeIn(text); isPlace {
		return passages, nil
	}
	rows, err := s.pool.Query(ctx, `
		SELECT DISTINCT ON (is_own, id) id, paragraph->>'text', paragraph->>'translation'
		FROM readings, jsonb_array_elements(paragraphs) WITH ORDINALITY AS listed (paragraph, place)
		WHERE (is_extra AND strpos(paragraph->>'translation', $1) > 0)
		   OR (is_own AND strpos(lower(paragraph->>'text'), lower($1)) > 0)
		ORDER BY is_own DESC, id, place LIMIT $2`, text, mostPassages)
	if err != nil {
		return nil, fmt.Errorf("search passages: %w", err)
	}
	found, err := pgx.CollectRows(rows, pgx.RowToStructByPos[Passage])
	if err != nil {
		return nil, fmt.Errorf("read passages: %w", err)
	}
	for _, passage := range found {
		passages = append(passages, passage.around(text))
	}
	return passages, nil
}

func (p Passage) around(text string) Passage {
	english := splitSentences(p.Text)
	if p.Translation == "" {
		p.Text = sentenceWith(english, text)
		return p
	}
	chinese := chineseSentence.FindAllString(p.Translation, -1)
	p.Text, p.Translation = "", sentenceWith(chinese, text)
	for i, sentence := range chinese {
		if len(chinese) == len(english) && strings.TrimSpace(sentence) == p.Translation {
			p.Text = english[i]
		}
	}
	return p
}

func sentenceWith(sentences []string, text string) string {
	for _, sentence := range sentences {
		if strings.Contains(strings.ToLower(sentence), strings.ToLower(text)) {
			return strings.TrimSpace(sentence)
		}
	}
	return strings.TrimSpace(strings.Join(sentences, " "))
}

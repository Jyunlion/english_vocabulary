package book

import (
	"context"
	"errors"
	"fmt"
	"slices"
	"strings"

	"github.com/jackc/pgx/v5"

	"github.com/Jyunlion/english_vocabulary/backend/internal/concurrent"
)

const (
	wrongPatternOptions = 3
	patternTable        = "word_patterns"
	collocationTable    = "word_collocations"
)

type PatternSentence struct {
	Text        string   `json:"text"`
	Translation string   `json:"translation"`
	Focus       []string `json:"focus"`
}

type Pattern struct {
	PatternSentence
	Phrase  string           `json:"phrase"`
	Meaning string           `json:"meaning"`
	Wrong   []string         `json:"wrong"`
	Tip     string           `json:"tip,omitempty"`
	Again   *PatternSentence `json:"again,omitempty"`
}

type ImportPattern struct {
	Headword string `json:"headword"`
	Pattern
}

func (p ImportPattern) validate() error {
	if p.Headword == "" || p.Phrase == "" || p.Meaning == "" || len(p.Focus) != 1 || p.Focus[0] == "" {
		return errors.New("headword, phrase, meaning and one focus are required")
	}
	answer := strings.ToLower(p.Focus[0])
	if !slices.Contains(strings.Fields(strings.ToLower(p.Phrase)), answer) {
		return fmt.Errorf("%q is not in the phrase", answer)
	}
	options := map[string]bool{answer: true}
	for _, wrong := range p.Wrong {
		if wrong != "" {
			options[strings.ToLower(wrong)] = true
		}
	}
	if len(p.Wrong) != wrongPatternOptions || len(options) != wrongPatternOptions+1 {
		return fmt.Errorf("%d different wrong options are required", wrongPatternOptions)
	}
	if p.Again != nil {
		if len(p.Again.Focus) != 1 || !strings.EqualFold(p.Again.Focus[0], answer) {
			return fmt.Errorf("again: %q must be the only focus", answer)
		}
		if err := validateText(p.Again.Text, p.Again.Translation, p.Again.Focus); err != nil {
			return fmt.Errorf("again: %w", err)
		}
	}
	return validateText(p.Text, p.Translation, p.Focus)
}

func importPatterns(ctx context.Context, tx pgx.Tx, table string, patterns []ImportPattern) error {
	if len(patterns) == 0 {
		return nil
	}
	if _, err := tx.Exec(ctx, `DELETE FROM `+table); err != nil {
		return err
	}
	_, err := tx.CopyFrom(ctx, pgx.Identifier{table}, []string{"headword", "detail"},
		pgx.CopyFromSlice(len(patterns), func(i int) ([]any, error) {
			return []any{patterns[i].Headword, patterns[i].Pattern}, nil
		}))
	return err
}

func (s *Store) WordsWithPatterns(ctx context.Context, wordIDs []int64, limit int) ([]int64, error) {
	return s.wordsAmong(ctx, `SELECT headword FROM `+patternTable, wordIDs, limit)
}

func (s *Store) WordsWithCollocations(ctx context.Context, wordIDs []int64, limit int) ([]int64, error) {
	return s.wordsAmong(ctx, `SELECT headword FROM `+collocationTable, wordIDs, limit)
}

func (s *Store) wordsAmong(ctx context.Context, headwords string, wordIDs []int64, limit int) ([]int64, error) {
	rows, err := s.pool.Query(ctx, `
		SELECT id FROM (
			SELECT DISTINCT ON (headword) id, array_position($1, id) AS place FROM words
			WHERE id = ANY ($1) AND headword IN (`+headwords+`) ORDER BY headword, place
		) AS found ORDER BY place LIMIT $2`, wordIDs, limit)
	if err != nil {
		return nil, fmt.Errorf("list words with exercises: %w", err)
	}
	return pgx.CollectRows(rows, pgx.RowTo[int64])
}

func (s *Store) addPatterns(ctx context.Context, words []Word) error {
	var patterns, collocations map[string]*Pattern
	err := concurrent.Run(ctx,
		func(ctx context.Context) (err error) {
			patterns, err = s.patternsOf(ctx, patternTable, words)
			return err
		},
		func(ctx context.Context) (err error) {
			collocations, err = s.patternsOf(ctx, collocationTable, words)
			return err
		},
	)
	if err != nil {
		return err
	}
	for i := range words {
		words[i].Pattern = patterns[words[i].Headword]
		words[i].Collocation = collocations[words[i].Headword]
	}
	return nil
}

func (s *Store) patternsOf(ctx context.Context, table string, words []Word) (map[string]*Pattern, error) {
	headwords := headwordsOfWords(words)
	rows, err := s.pool.Query(ctx, `SELECT headword, detail FROM `+table+` WHERE headword = ANY ($1)`, headwords)
	if err != nil {
		return nil, fmt.Errorf("list %s: %w", table, err)
	}
	found, err := pgx.CollectRows(rows, pgx.RowToStructByPos[struct {
		Headword string
		Detail   Pattern
	}])
	if err != nil {
		return nil, fmt.Errorf("read %s: %w", table, err)
	}
	patterns := make(map[string]*Pattern, len(found))
	for i := range found {
		patterns[found[i].Headword] = &found[i].Detail
	}
	return patterns, nil
}

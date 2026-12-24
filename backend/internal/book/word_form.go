package book

import (
	"context"
	"errors"
	"fmt"

	"github.com/jackc/pgx/v5"
)

const formsPerQuestion = 4

type Form struct {
	Term string `json:"term"`
	Sense
}

type WordForm struct {
	Text        string   `json:"text"`
	Translation string   `json:"translation"`
	Focus       []string `json:"focus"`
	Forms       []Form   `json:"forms"`
	Reason      string   `json:"reason"`
}

type ImportWordForm struct {
	Headword string `json:"headword"`
	WordForm
}

func (w ImportWordForm) validate() error {
	if w.Headword == "" || w.Reason == "" || len(w.Focus) != 1 {
		return errors.New("headword, reason and one focus are required")
	}
	terms := map[string]bool{}
	for _, form := range w.Forms {
		if form.Term == "" || form.PartOfSpeech == "" || form.Meaning == "" {
			return errors.New("every form needs a term, part of speech and meaning")
		}
		terms[form.Term] = true
	}
	if len(w.Forms) != formsPerQuestion || len(terms) != formsPerQuestion {
		return fmt.Errorf("%d different forms are required", formsPerQuestion)
	}
	if !terms[w.Focus[0]] {
		return fmt.Errorf("%q is not among the forms", w.Focus[0])
	}
	return validateText(w.Text, w.Translation, w.Focus)
}

func importWordForms(ctx context.Context, tx pgx.Tx, wordForms []ImportWordForm) error {
	if len(wordForms) == 0 {
		return nil
	}
	if _, err := tx.Exec(ctx, `DELETE FROM word_forms`); err != nil {
		return err
	}
	_, err := tx.CopyFrom(ctx, pgx.Identifier{"word_forms"}, []string{"headword", "detail"},
		pgx.CopyFromSlice(len(wordForms), func(i int) ([]any, error) {
			return []any{wordForms[i].Headword, wordForms[i].WordForm}, nil
		}))
	return err
}

func (s *Store) WordsWithForms(ctx context.Context, wordIDs []int64, limit int) ([]int64, error) {
	return s.wordsAmong(ctx, `SELECT headword FROM word_forms`, wordIDs, limit)
}

func (s *Store) addWordForms(ctx context.Context, words []Word) error {
	headwords := make([]string, len(words))
	for i, word := range words {
		headwords[i] = word.Headword
	}
	rows, err := s.pool.Query(ctx, `SELECT headword, detail FROM word_forms WHERE headword = ANY ($1)`, headwords)
	if err != nil {
		return fmt.Errorf("list word forms: %w", err)
	}
	found, err := pgx.CollectRows(rows, pgx.RowToStructByPos[struct {
		Headword string
		Detail   WordForm
	}])
	if err != nil {
		return fmt.Errorf("read word forms: %w", err)
	}
	wordForms := make(map[string]*WordForm, len(found))
	for i := range found {
		wordForms[found[i].Headword] = &found[i].Detail
	}
	for i := range words {
		words[i].WordForm = wordForms[words[i].Headword]
	}
	return nil
}

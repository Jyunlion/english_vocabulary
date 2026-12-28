package book

import (
	"context"
	"errors"
	"fmt"

	"github.com/jackc/pgx/v5"
)

type NewSentence struct {
	Text        string   `json:"text"`
	Translation string   `json:"translation"`
	Focus       []string `json:"focus"`
	Senses      Senses   `json:"senses,omitempty"`
}

type ImportSentence struct {
	Headword string `json:"headword"`
	NewSentence
}

func (s ImportSentence) validate() error {
	if s.Headword == "" || len(s.Focus) == 0 {
		return errors.New("headword and focus are required")
	}
	if err := validateText(s.Text, s.Translation, s.Focus); err != nil {
		return err
	}
	return s.Senses.validate(s.Text)
}

func importSentences(ctx context.Context, tx pgx.Tx, sentences []ImportSentence) error {
	if len(sentences) == 0 {
		return nil
	}
	if _, err := tx.Exec(ctx, `DELETE FROM new_sentences`); err != nil {
		return err
	}
	_, err := tx.CopyFrom(ctx, pgx.Identifier{"new_sentences"}, []string{"headword", "detail"},
		pgx.CopyFromSlice(len(sentences), func(i int) ([]any, error) {
			return []any{sentences[i].Headword, sentences[i].NewSentence}, nil
		}))
	return err
}

func (s *Store) addNewSentences(ctx context.Context, words []Word) error {
	headwords := headwordsOfWords(words)
	rows, err := s.pool.Query(ctx, `SELECT headword, detail FROM new_sentences WHERE headword = ANY ($1)`, headwords)
	if err != nil {
		return fmt.Errorf("list new sentences: %w", err)
	}
	found, err := pgx.CollectRows(rows, pgx.RowToStructByPos[struct {
		Headword string
		Detail   NewSentence
	}])
	if err != nil {
		return fmt.Errorf("read new sentences: %w", err)
	}
	for _, sentence := range found {
		for i := range words {
			if words[i].Headword == sentence.Headword {
				words[i].NewSentence = &sentence.Detail
			}
		}
	}
	return nil
}

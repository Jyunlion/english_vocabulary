package study

import (
	"context"
	"errors"
	"fmt"
	"strings"
	"time"
	"unicode/utf8"

	"github.com/jackc/pgx/v5"
)

const (
	maxSavedMeaningLength  = 200
	maxSavedSentenceLength = 1000
)

var ErrInvalidSavedWord = errors.New("saved word is not valid")

type SavedWord struct {
	Term         string     `json:"term"`
	Meaning      string     `json:"meaning"`
	Sentence     string     `json:"sentence"`
	Focus        string     `json:"focus"`
	SavedAt      time.Time  `json:"savedAt"`
	RememberedAt *time.Time `json:"rememberedAt"`
	Times        int        `json:"times"`
}

type ListedWord struct {
	ID int64 `json:"id"`
	SavedWord
	IsWaiting bool `json:"isWaiting"`
}

func (w SavedWord) valid() bool {
	return validTerm(w.Term) && w.Meaning != "" && utf8.RuneCountInString(w.Meaning) <= maxSavedMeaningLength &&
		utf8.RuneCountInString(w.Sentence) <= maxSavedSentenceLength && utf8.RuneCountInString(w.Focus) <= maxTermLength && w.Times >= 0
}

func (w SavedWord) isWaiting(now time.Time) bool {
	return w.RememberedAt == nil || RememberedTerm{Term: w.Term, RememberedAt: *w.RememberedAt, Times: w.Times}.isAskedAgain(now)
}

func (s *Service) SavedWords(ctx context.Context) ([]ListedWord, error) {
	rows, err := s.store.pool.Query(ctx, `
		SELECT id, term, meaning, sentence, focus, saved_at, remembered_at, times FROM saved_words ORDER BY saved_at DESC, id DESC`)
	if err != nil {
		return nil, fmt.Errorf("list saved words: %w", err)
	}
	words := []ListedWord{}
	var word ListedWord
	_, err = pgx.ForEachRow(rows, []any{&word.ID, &word.Term, &word.Meaning, &word.Sentence, &word.Focus, &word.SavedAt, &word.RememberedAt, &word.Times}, func() error {
		listed := word
		listed.IsWaiting = listed.isWaiting(s.now())
		words = append(words, listed)
		return nil
	})
	if err != nil {
		return nil, fmt.Errorf("list saved words: %w", err)
	}
	return words, nil
}

func (s *Service) SaveWord(ctx context.Context, word SavedWord) error {
	word.Term, word.Meaning = strings.TrimSpace(word.Term), strings.TrimSpace(word.Meaning)
	word.Times = 0
	if !word.valid() {
		return ErrInvalidSavedWord
	}
	_, err := s.store.pool.Exec(ctx, `
		INSERT INTO saved_words (term, meaning, sentence, focus, saved_at) VALUES ($1, $2, $3, $4, $5)
		ON CONFLICT (term) DO UPDATE SET meaning = excluded.meaning, sentence = excluded.sentence, focus = excluded.focus`,
		word.Term, word.Meaning, word.Sentence, word.Focus, s.now())
	if err != nil {
		return fmt.Errorf("save word %q: %w", word.Term, err)
	}
	return nil
}

func (s *Service) RemoveSavedWord(ctx context.Context, term string) error {
	return s.changeSavedWord(ctx, term, `DELETE FROM saved_words WHERE term = $1`)
}

func (s *Service) RememberSavedWord(ctx context.Context, term string) error {
	words, err := s.SavedWords(ctx)
	if err != nil {
		return err
	}
	for _, word := range words {
		if word.Term == term && word.IsWaiting {
			return s.changeSavedWord(ctx, term, `UPDATE saved_words SET remembered_at = $2, times = times + 1 WHERE term = $1`, s.now())
		}
	}
	return nil
}

func (s *Service) ForgetSavedWord(ctx context.Context, term string) error {
	return s.changeSavedWord(ctx, term, `UPDATE saved_words SET remembered_at = NULL, times = 0 WHERE term = $1`)
}

func (s *Service) changeSavedWord(ctx context.Context, term, statement string, arguments ...any) error {
	if _, err := s.store.pool.Exec(ctx, statement, append([]any{term}, arguments...)...); err != nil {
		return fmt.Errorf("change saved word %q: %w", term, err)
	}
	return nil
}

func backupSavedWords(ctx context.Context, tx pgx.Tx) ([]SavedWord, error) {
	rows, err := tx.Query(ctx, `SELECT term, meaning, sentence, focus, saved_at, remembered_at, times FROM saved_words ORDER BY saved_at, id`)
	if err != nil {
		return nil, err
	}
	return pgx.CollectRows(rows, pgx.RowToStructByPos[SavedWord])
}

func restoreSavedWords(ctx context.Context, tx pgx.Tx, words []SavedWord) error {
	if words == nil {
		return nil
	}
	if _, err := tx.Exec(ctx, `DELETE FROM saved_words`); err != nil {
		return err
	}
	rows := make([][]any, 0, len(words))
	for _, word := range words {
		rows = append(rows, []any{word.Term, word.Meaning, word.Sentence, word.Focus, word.SavedAt, word.RememberedAt, word.Times})
	}
	_, err := tx.CopyFrom(ctx, pgx.Identifier{"saved_words"}, []string{"term", "meaning", "sentence", "focus", "saved_at", "remembered_at", "times"}, pgx.CopyFromRows(rows))
	return err
}

package study

import (
	"context"
	"errors"
	"fmt"
	"strings"
	"time"
	"unicode/utf8"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
)

const (
	maxKeptTextLength   = 1000
	maxKeptSourceLength = 200
)

var ErrInvalidKeptSentence = errors.New("kept sentence is not valid")

type KeptSentence struct {
	ID          uuid.UUID `json:"id"`
	Text        string    `json:"text"`
	Translation string    `json:"translation"`
	Source      string    `json:"source"`
	KeptAt      time.Time `json:"keptAt"`
}

func (k KeptSentence) valid() bool {
	return strings.TrimSpace(k.Text) != "" && utf8.RuneCountInString(k.Text) <= maxKeptTextLength &&
		utf8.RuneCountInString(k.Translation) <= maxKeptTextLength && utf8.RuneCountInString(k.Source) <= maxKeptSourceLength
}

func (s *Service) KeptSentences(ctx context.Context) ([]KeptSentence, error) {
	rows, err := s.store.pool.Query(ctx, `SELECT id, text, translation, source, kept_at FROM kept_sentences ORDER BY kept_at DESC, id`)
	if err != nil {
		return nil, fmt.Errorf("list kept sentences: %w", err)
	}
	return pgx.CollectRows(rows, pgx.RowToStructByPos[KeptSentence])
}

func (s *Service) KeepSentence(ctx context.Context, sentence KeptSentence) error {
	if !sentence.valid() {
		return ErrInvalidKeptSentence
	}
	if now := s.now(); sentence.KeptAt.IsZero() || sentence.KeptAt.After(now) {
		sentence.KeptAt = now
	}
	_, err := s.store.pool.Exec(ctx, `
		INSERT INTO kept_sentences (id, text, translation, source, kept_at) VALUES ($1, $2, $3, $4, $5)
		ON CONFLICT DO NOTHING`, sentence.ID, sentence.Text, sentence.Translation, sentence.Source, sentence.KeptAt)
	if err != nil {
		return fmt.Errorf("keep sentence: %w", err)
	}
	return nil
}

func (s *Service) DropSentence(ctx context.Context, id uuid.UUID) error {
	if _, err := s.store.pool.Exec(ctx, `DELETE FROM kept_sentences WHERE id = $1`, id); err != nil {
		return fmt.Errorf("drop sentence %s: %w", id, err)
	}
	return nil
}

func backupKeptSentences(ctx context.Context, tx pgx.Tx) ([]KeptSentence, error) {
	rows, err := tx.Query(ctx, `SELECT id, text, translation, source, kept_at FROM kept_sentences ORDER BY kept_at, id`)
	if err != nil {
		return nil, err
	}
	return pgx.CollectRows(rows, pgx.RowToStructByPos[KeptSentence])
}

func areValidKeptSentences(sentences []KeptSentence) bool {
	ids, texts := map[uuid.UUID]bool{}, map[string]bool{}
	for _, sentence := range sentences {
		if !sentence.valid() || sentence.KeptAt.IsZero() || ids[sentence.ID] || texts[sentence.Text] {
			return false
		}
		ids[sentence.ID], texts[sentence.Text] = true, true
	}
	return true
}

func restoreKeptSentences(ctx context.Context, tx pgx.Tx, sentences []KeptSentence) error {
	if sentences == nil {
		return nil
	}
	if _, err := tx.Exec(ctx, `DELETE FROM kept_sentences`); err != nil {
		return err
	}
	_, err := tx.CopyFrom(ctx, pgx.Identifier{"kept_sentences"}, []string{"id", "text", "translation", "source", "kept_at"},
		pgx.CopyFromSlice(len(sentences), func(i int) ([]any, error) {
			k := sentences[i]
			return []any{k.ID, k.Text, k.Translation, k.Source, k.KeptAt}, nil
		}))
	return err
}

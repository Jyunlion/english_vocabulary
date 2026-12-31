package study

import (
	"context"
	"errors"
	"fmt"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
)

type rememberedAnswer struct{}

func ForAnswer(ctx context.Context, id uuid.UUID) context.Context {
	return context.WithValue(ctx, rememberedAnswer{}, id)
}

type remembered struct {
	isSavedWord bool
	term        string
	at          *time.Time
	times       int
}

func (r remembered) isWaiting(now time.Time) bool {
	return r.at == nil || RememberedTerm{RememberedAt: *r.at, Times: r.times}.isAskedAgain(now)
}

func (s *Service) remember(ctx context.Context, isSavedWord bool, term string) error {
	return s.changeRemembered(ctx, isSavedWord, term, func(r *remembered) bool {
		now := s.now()
		if !r.isWaiting(now) {
			return false
		}
		r.at, r.times = &now, r.times+1
		return true
	})
}

func (s *Service) forget(ctx context.Context, isSavedWord bool, term string) error {
	return s.changeRemembered(ctx, isSavedWord, term, func(r *remembered) bool {
		wasRemembered := r.at != nil
		r.at, r.times = nil, 0
		return wasRemembered
	})
}

func (s *Service) changeRemembered(ctx context.Context, isSavedWord bool, term string, change func(*remembered) bool) error {
	err := pgx.BeginFunc(ctx, s.store.pool, func(tx pgx.Tx) error {
		prior, err := readRemembered(ctx, tx, isSavedWord, term)
		if err != nil {
			return err
		}
		next := prior
		if !change(&next) {
			return nil
		}
		if answerID, isGiven := ctx.Value(rememberedAnswer{}).(uuid.UUID); isGiven {
			_, err := tx.Exec(ctx, `
				INSERT INTO remembered_changes (is_saved_word, term, answer_id, prior_remembered_at, prior_times) VALUES ($1, $2, $3, $4, $5)
				ON CONFLICT (is_saved_word, term) DO UPDATE
				SET answer_id = excluded.answer_id, prior_remembered_at = excluded.prior_remembered_at, prior_times = excluded.prior_times`,
				isSavedWord, term, answerID, prior.at, prior.times)
			if err != nil {
				return err
			}
		}
		return next.write(ctx, tx)
	})
	if err != nil {
		return fmt.Errorf("change whether %q is remembered: %w", term, err)
	}
	return nil
}

func (s *Service) UndoRemembered(ctx context.Context, answerID uuid.UUID) error {
	err := pgx.BeginFunc(ctx, s.store.pool, func(tx pgx.Tx) error {
		var prior remembered
		err := tx.QueryRow(ctx, `
			DELETE FROM remembered_changes WHERE answer_id = $1
			RETURNING is_saved_word, term, prior_remembered_at, prior_times`, answerID,
		).Scan(&prior.isSavedWord, &prior.term, &prior.at, &prior.times)
		if errors.Is(err, pgx.ErrNoRows) {
			return nil
		}
		if err != nil {
			return err
		}
		return prior.write(ctx, tx)
	})
	if err != nil {
		return fmt.Errorf("undo remembering: %w", err)
	}
	return nil
}

func readRemembered(ctx context.Context, tx pgx.Tx, isSavedWord bool, term string) (remembered, error) {
	found := remembered{isSavedWord: isSavedWord, term: term}
	query := `SELECT remembered_at, times FROM remembered_terms WHERE term = $1 FOR UPDATE`
	if isSavedWord {
		query = `SELECT remembered_at, times FROM saved_words WHERE term = $1 FOR UPDATE`
	}
	err := tx.QueryRow(ctx, query, term).Scan(&found.at, &found.times)
	if errors.Is(err, pgx.ErrNoRows) {
		return found, nil
	}
	return found, err
}

func (r remembered) write(ctx context.Context, tx pgx.Tx) error {
	var err error
	switch {
	case r.isSavedWord:
		_, err = tx.Exec(ctx, `UPDATE saved_words SET remembered_at = $2, times = $3 WHERE term = $1`, r.term, r.at, r.times)
	case r.at == nil:
		_, err = tx.Exec(ctx, `DELETE FROM remembered_terms WHERE term = $1`, r.term)
	default:
		_, err = tx.Exec(ctx, `
			INSERT INTO remembered_terms (term, remembered_at, times) VALUES ($1, $2, $3)
			ON CONFLICT (term) DO UPDATE SET remembered_at = excluded.remembered_at, times = excluded.times`, r.term, r.at, r.times)
	}
	return err
}

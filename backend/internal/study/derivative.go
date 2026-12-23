package study

import (
	"context"
	"errors"
	"fmt"
	"slices"
	"time"
	"unicode/utf8"

	"github.com/jackc/pgx/v5"

	"github.com/Jyunlion/english_vocabulary/backend/internal/book"
)

const (
	derivativesPerRound = 20
	maxTermLength       = 100
)

var ErrInvalidTerm = errors.New("term is empty or too long")

type Derivatives struct {
	Size       book.Size      `json:"size"`
	Remembered int            `json:"remembered"`
	Waiting    int            `json:"waiting"`
	Terms      []string       `json:"terms"`
	Words      []WordProgress `json:"words"`
}

type BackupDerivative struct {
	Term         string    `json:"term"`
	RememberedAt time.Time `json:"rememberedAt"`
}

func (d BackupDerivative) valid() bool {
	return validTerm(d.Term) && !d.RememberedAt.IsZero()
}

func validTerm(term string) bool {
	return term != "" && utf8.RuneCountInString(term) <= maxTermLength
}

func (s *Service) Derivatives(ctx context.Context) (Derivatives, error) {
	size, err := s.book.Size(ctx)
	if err != nil {
		return Derivatives{}, err
	}
	all, err := s.book.Derivatives(ctx)
	if err != nil {
		return Derivatives{}, err
	}
	remembered, err := s.store.rememberedDerivatives(ctx)
	if err != nil {
		return Derivatives{}, err
	}
	cards, err := s.store.cards(ctx)
	if err != nil {
		return Derivatives{}, err
	}
	derivatives := Derivatives{Size: size, Terms: []string{}, Words: []WordProgress{}}
	waiting := []book.Derivative{}
	seen := map[string]bool{}
	for _, derivative := range byLatestWord(all, cards) {
		if seen[derivative.Term] {
			continue
		}
		seen[derivative.Term] = true
		switch {
		case remembered[derivative.Term]:
			derivatives.Remembered++
		case status(cards, derivative.WordID) != "new":
			waiting = append(waiting, derivative)
		}
	}
	derivatives.Waiting = len(waiting)
	ids := []int64{}
	for _, derivative := range waiting[:min(len(waiting), derivativesPerRound)] {
		derivatives.Terms = append(derivatives.Terms, derivative.Term)
		if !slices.Contains(ids, derivative.WordID) {
			ids = append(ids, derivative.WordID)
		}
	}
	words, err := s.book.Words(ctx, ids)
	if err != nil {
		return Derivatives{}, err
	}
	standings, err := s.standings(ctx)
	if err != nil {
		return Derivatives{}, err
	}
	for _, word := range words {
		derivatives.Words = append(derivatives.Words, standings.of(word))
	}
	return derivatives, nil
}

func byLatestWord(derivatives []book.Derivative, cards map[int64]card) []book.Derivative {
	return slices.SortedStableFunc(slices.Values(derivatives), func(a, b book.Derivative) int {
		return learnedOn(cards, b.WordID).Compare(learnedOn(cards, a.WordID))
	})
}

func learnedOn(cards map[int64]card, wordID int64) time.Time {
	if status(cards, wordID) == "new" {
		return time.Time{}
	}
	return cards[wordID].IntroducedOn
}

func (s *Service) RememberDerivative(ctx context.Context, term string) error {
	if !validTerm(term) {
		return ErrInvalidTerm
	}
	if _, err := s.store.pool.Exec(ctx, `INSERT INTO remembered_derivatives (term) VALUES ($1) ON CONFLICT DO NOTHING`, term); err != nil {
		return fmt.Errorf("remember derivative %q: %w", term, err)
	}
	return nil
}

func (s *Service) ForgetDerivative(ctx context.Context, term string) error {
	if _, err := s.store.pool.Exec(ctx, `DELETE FROM remembered_derivatives WHERE term = $1`, term); err != nil {
		return fmt.Errorf("forget derivative %q: %w", term, err)
	}
	return nil
}

func (s *Store) rememberedDerivatives(ctx context.Context) (map[string]bool, error) {
	rows, err := s.pool.Query(ctx, `SELECT term FROM remembered_derivatives`)
	if err != nil {
		return nil, fmt.Errorf("list remembered derivatives: %w", err)
	}
	terms, err := pgx.CollectRows(rows, pgx.RowTo[string])
	if err != nil {
		return nil, fmt.Errorf("list remembered derivatives: %w", err)
	}
	remembered := make(map[string]bool, len(terms))
	for _, term := range terms {
		remembered[term] = true
	}
	return remembered, nil
}

func backupDerivatives(ctx context.Context, tx pgx.Tx) ([]BackupDerivative, error) {
	rows, err := tx.Query(ctx, `SELECT term, remembered_at FROM remembered_derivatives ORDER BY remembered_at, term`)
	if err != nil {
		return nil, err
	}
	return pgx.CollectRows(rows, pgx.RowToStructByPos[BackupDerivative])
}

func restoreDerivatives(ctx context.Context, tx pgx.Tx, derivatives []BackupDerivative) error {
	if derivatives == nil {
		return nil
	}
	if _, err := tx.Exec(ctx, `DELETE FROM remembered_derivatives`); err != nil {
		return err
	}
	for _, derivative := range derivatives {
		_, err := tx.Exec(ctx, `
			INSERT INTO remembered_derivatives (term, remembered_at) VALUES ($1, $2) ON CONFLICT DO NOTHING`, derivative.Term, derivative.RememberedAt)
		if err != nil {
			return err
		}
	}
	return nil
}

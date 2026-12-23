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
	termsPerRound = 20
	maxTermLength = 100
)

var ErrInvalidTerm = errors.New("term is empty or too long")

type RelatedTerms struct {
	Size       book.Size      `json:"size"`
	Remembered int            `json:"remembered"`
	Waiting    int            `json:"waiting"`
	Terms      []string       `json:"terms"`
	Words      []WordProgress `json:"words"`
}

type BackupTerm struct {
	Term         string    `json:"term"`
	RememberedAt time.Time `json:"rememberedAt"`
}

func (t BackupTerm) valid() bool {
	return validTerm(t.Term) && !t.RememberedAt.IsZero()
}

func validTerm(term string) bool {
	return term != "" && utf8.RuneCountInString(term) <= maxTermLength
}

func (s *Service) RelatedTerms(ctx context.Context) (RelatedTerms, error) {
	size, err := s.book.Size(ctx)
	if err != nil {
		return RelatedTerms{}, err
	}
	all, err := s.book.RelatedTerms(ctx)
	if err != nil {
		return RelatedTerms{}, err
	}
	remembered, err := s.store.rememberedTerms(ctx)
	if err != nil {
		return RelatedTerms{}, err
	}
	cards, err := s.store.cards(ctx)
	if err != nil {
		return RelatedTerms{}, err
	}
	related := RelatedTerms{Size: size, Terms: []string{}, Words: []WordProgress{}}
	waiting := []book.RelatedTerm{}
	seen := map[string]bool{}
	for _, term := range byLatestWord(all, cards) {
		if seen[term.Term] {
			continue
		}
		seen[term.Term] = true
		switch {
		case remembered[term.Term]:
			related.Remembered++
		case status(cards, term.WordID) != "new":
			waiting = append(waiting, term)
		}
	}
	related.Waiting = len(waiting)
	ids := []int64{}
	for _, term := range waiting[:min(len(waiting), termsPerRound)] {
		related.Terms = append(related.Terms, term.Term)
		if !slices.Contains(ids, term.WordID) {
			ids = append(ids, term.WordID)
		}
	}
	words, err := s.book.Words(ctx, ids)
	if err != nil {
		return RelatedTerms{}, err
	}
	standings, err := s.standings(ctx)
	if err != nil {
		return RelatedTerms{}, err
	}
	for _, word := range words {
		related.Words = append(related.Words, standings.of(word))
	}
	return related, nil
}

func byLatestWord(terms []book.RelatedTerm, cards map[int64]card) []book.RelatedTerm {
	return slices.SortedStableFunc(slices.Values(terms), func(a, b book.RelatedTerm) int {
		return learnedOn(cards, b.WordID).Compare(learnedOn(cards, a.WordID))
	})
}

func learnedOn(cards map[int64]card, wordID int64) time.Time {
	if status(cards, wordID) == "new" {
		return time.Time{}
	}
	return cards[wordID].IntroducedOn
}

func (s *Service) RememberTerm(ctx context.Context, term string) error {
	if !validTerm(term) {
		return ErrInvalidTerm
	}
	if _, err := s.store.pool.Exec(ctx, `INSERT INTO remembered_terms (term) VALUES ($1) ON CONFLICT DO NOTHING`, term); err != nil {
		return fmt.Errorf("remember term %q: %w", term, err)
	}
	return nil
}

func (s *Service) ForgetTerm(ctx context.Context, term string) error {
	if _, err := s.store.pool.Exec(ctx, `DELETE FROM remembered_terms WHERE term = $1`, term); err != nil {
		return fmt.Errorf("forget term %q: %w", term, err)
	}
	return nil
}

func (s *Store) rememberedTerms(ctx context.Context) (map[string]bool, error) {
	rows, err := s.pool.Query(ctx, `SELECT term FROM remembered_terms`)
	if err != nil {
		return nil, fmt.Errorf("list remembered terms: %w", err)
	}
	terms, err := pgx.CollectRows(rows, pgx.RowTo[string])
	if err != nil {
		return nil, fmt.Errorf("list remembered terms: %w", err)
	}
	remembered := make(map[string]bool, len(terms))
	for _, term := range terms {
		remembered[term] = true
	}
	return remembered, nil
}

func backupTerms(ctx context.Context, tx pgx.Tx) ([]BackupTerm, error) {
	rows, err := tx.Query(ctx, `SELECT term, remembered_at FROM remembered_terms ORDER BY remembered_at, term`)
	if err != nil {
		return nil, err
	}
	return pgx.CollectRows(rows, pgx.RowToStructByPos[BackupTerm])
}

func restoreTerms(ctx context.Context, tx pgx.Tx, terms []BackupTerm) error {
	if terms == nil {
		return nil
	}
	if _, err := tx.Exec(ctx, `DELETE FROM remembered_terms`); err != nil {
		return err
	}
	for _, term := range terms {
		_, err := tx.Exec(ctx, `
			INSERT INTO remembered_terms (term, remembered_at) VALUES ($1, $2) ON CONFLICT DO NOTHING`, term.Term, term.RememberedAt)
		if err != nil {
			return err
		}
	}
	return nil
}

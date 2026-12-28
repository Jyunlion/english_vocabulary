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
	"github.com/Jyunlion/english_vocabulary/backend/internal/concurrent"
)

const (
	termsPerRound = 20
	maxTermLength = 100
)

var daysUntilAskedAgain = []int{30, 120}

var ErrInvalidTerm = errors.New("term is empty or too long")

type RelatedTerms struct {
	Size        book.Size           `json:"size"`
	Remembered  int                 `json:"remembered"`
	Waiting     int                 `json:"waiting"`
	Terms       []string            `json:"terms"`
	Words       []WordProgress      `json:"words"`
	Choices     map[string][]Choice `json:"choices"`
	NextChoices map[string][]Choice `json:"nextChoices"`
}

type RememberedTerm struct {
	Term         string    `json:"term"`
	RememberedAt time.Time `json:"rememberedAt"`
	Times        int       `json:"times"`
}

func (t RememberedTerm) valid() bool {
	return validTerm(t.Term) && !t.RememberedAt.IsZero() && t.Times >= 0
}

func (t RememberedTerm) isAskedAgain(now time.Time) bool {
	return t.Times <= len(daysUntilAskedAgain) && !now.Before(t.RememberedAt.AddDate(0, 0, daysUntilAskedAgain[max(t.Times, 1)-1]))
}

func validTerm(term string) bool {
	return term != "" && utf8.RuneCountInString(term) <= maxTermLength
}

func (s *Service) RelatedTerms(ctx context.Context) (RelatedTerms, error) {
	related := RelatedTerms{Terms: []string{}, Words: []WordProgress{}, Choices: map[string][]Choice{}, NextChoices: map[string][]Choice{}}
	var all []book.RelatedTerm
	var remembered map[string]RememberedTerm
	var standings standings
	err := concurrent.Run(ctx,
		concurrent.Into(&related.Size, s.book.Size),
		concurrent.Into(&all, s.book.RelatedTerms),
		concurrent.Into(&remembered, s.store.rememberedTerms),
		concurrent.Into(&standings, s.standings),
	)
	if err != nil {
		return RelatedTerms{}, err
	}
	cards := standings.cards
	again, waiting := []book.RelatedTerm{}, []book.RelatedTerm{}
	seen := map[string]bool{}
	for _, term := range byLatestWord(all, cards) {
		if seen[term.Term] {
			continue
		}
		seen[term.Term] = true
		known, isRemembered := remembered[term.Term]
		if isRemembered {
			related.Remembered++
		}
		switch {
		case isRemembered && known.isAskedAgain(s.now()):
			again = append(again, term)
		case !isRemembered && status(cards, term.WordID) != "new":
			waiting = append(waiting, term)
		}
	}
	waiting = slices.Concat(again, waiting)
	related.Waiting = len(waiting)
	ids := []int64{}
	for _, term := range waiting[:min(len(waiting), termsPerRound)] {
		related.Terms = append(related.Terms, term.Term)
		if !slices.Contains(ids, term.WordID) {
			ids = append(ids, term.WordID)
		}
	}
	var words []book.Word
	err = concurrent.Run(ctx,
		func(ctx context.Context) (err error) {
			related.Choices, related.NextChoices, err = s.choices(ctx, related.Terms, cards)
			return err
		},
		concurrent.IntoWith(&words, s.book.Words, ids),
	)
	if err != nil {
		return RelatedTerms{}, err
	}
	for _, word := range words {
		related.Words = append(related.Words, standings.of(word))
	}
	return related, nil
}

func (s *Service) choices(ctx context.Context, terms []string, cards map[int64]card) (first, next map[string][]Choice, err error) {
	first, next = map[string][]Choice{}, map[string][]Choice{}
	if len(terms) == 0 {
		return first, next, nil
	}
	explained, err := s.book.Explained(ctx)
	if err != nil {
		return nil, nil, err
	}
	isLearned := func(wordID int64) bool { return status(cards, wordID) != "new" }
	used := map[string]bool{}
	for _, choices := range []map[string][]Choice{first, next} {
		for _, term := range terms {
			if wrong := wrongChoices(term, s.Today().Format(time.DateOnly), explained, isLearned, used); wrong != nil {
				choices[term] = wrong
			}
		}
	}
	return first, next, nil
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
	remembered, err := s.store.rememberedTerms(ctx)
	if err != nil {
		return err
	}
	known, isRemembered := remembered[term]
	if isRemembered && !known.isAskedAgain(s.now()) {
		return nil
	}
	_, err = s.store.pool.Exec(ctx, `
		INSERT INTO remembered_terms (term, remembered_at, times) VALUES ($1, $2, $3)
		ON CONFLICT (term) DO UPDATE SET remembered_at = excluded.remembered_at, times = excluded.times`, term, s.now(), known.Times+1)
	if err != nil {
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

func (s *Store) rememberedTerms(ctx context.Context) (map[string]RememberedTerm, error) {
	rows, err := s.pool.Query(ctx, `SELECT term, remembered_at, times FROM remembered_terms`)
	if err != nil {
		return nil, fmt.Errorf("list remembered terms: %w", err)
	}
	terms, err := pgx.CollectRows(rows, pgx.RowToStructByPos[RememberedTerm])
	if err != nil {
		return nil, fmt.Errorf("list remembered terms: %w", err)
	}
	remembered := make(map[string]RememberedTerm, len(terms))
	for _, term := range terms {
		remembered[term.Term] = term
	}
	return remembered, nil
}

func backupTerms(ctx context.Context, tx pgx.Tx) ([]RememberedTerm, error) {
	rows, err := tx.Query(ctx, `SELECT term, remembered_at, times FROM remembered_terms ORDER BY remembered_at, term`)
	if err != nil {
		return nil, err
	}
	return pgx.CollectRows(rows, pgx.RowToStructByPos[RememberedTerm])
}

func restoreTerms(ctx context.Context, tx pgx.Tx, terms []RememberedTerm) error {
	if terms == nil {
		return nil
	}
	if _, err := tx.Exec(ctx, `DELETE FROM remembered_terms`); err != nil {
		return err
	}
	batch := &pgx.Batch{}
	for _, term := range terms {
		batch.Queue(`
			INSERT INTO remembered_terms (term, remembered_at, times) VALUES ($1, $2, $3) ON CONFLICT DO NOTHING`, term.Term, term.RememberedAt, max(term.Times, 1))
	}
	return tx.SendBatch(ctx, batch).Close()
}

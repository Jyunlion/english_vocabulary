package study

import (
	"context"
	"fmt"
	"slices"
	"time"

	"github.com/jackc/pgx/v5"

	"github.com/Jyunlion/english_vocabulary/backend/internal/book"
)

const (
	knownConfirmedPerDay = 10
	percentLookedThrough = 90
	noticeableKnownShare = 0.05
)

type UnlearnedWord struct {
	ID        int64        `json:"id"`
	Headword  string       `json:"headword"`
	Page      int          `json:"page"`
	Senses    []book.Sense `json:"senses"`
	Frequency string       `json:"frequency"`
}

func (p plan) shareKnownAhead(known map[int64]bool) float64 {
	var knownAt, unseenAt []int
	position := 0
	for _, section := range p.sections {
		for _, id := range section.WordIDs {
			if known[id] {
				knownAt = append(knownAt, position)
			} else if _, isIntroduced := p.cards[id]; !isIntroduced {
				unseenAt = append(unseenAt, position)
			}
			position++
		}
	}
	if len(knownAt) == 0 || len(unseenAt) == 0 {
		return 0
	}
	lookedThrough := knownAt[(len(knownAt)-1)*percentLookedThrough/100]
	passedOver, _ := slices.BinarySearch(unseenAt, lookedThrough)
	share := float64(len(knownAt)) / float64(len(p.cards)+passedOver+assumedNewWords)
	return share * float64(len(unseenAt)-passedOver) / float64(len(unseenAt))
}

func (s *Service) UnlearnedWords(ctx context.Context) ([]UnlearnedWord, error) {
	return s.store.unlearnedWords(ctx)
}

func (s *Store) unlearnedWords(ctx context.Context) ([]UnlearnedWord, error) {
	rows, err := s.pool.Query(ctx, `
		SELECT id, headword, page, senses, coalesce(level, '') FROM (
			SELECT DISTINCT ON (lower(w.headword)) w.id, w.headword, w.page, w.detail->'senses' AS senses,
				s.part, s.start_page, s.ordinal AS section_ordinal, w.ordinal
			FROM words w JOIN sections s ON s.id = w.section_id
			WHERE lower(w.headword) NOT IN (SELECT lower(met.headword) FROM words met JOIN cards ON cards.word_id = met.id)
			ORDER BY lower(w.headword), s.part, s.start_page, s.ordinal, w.ordinal) unlearned
		LEFT JOIN word_frequencies USING (headword)
		ORDER BY CASE level WHEN 'common' THEN 1 WHEN 'rare' THEN 3 ELSE 2 END, part, start_page, section_ordinal, ordinal`)
	if err != nil {
		return nil, fmt.Errorf("list unlearned words: %w", err)
	}
	words, err := pgx.CollectRows(rows, pgx.RowToStructByPos[UnlearnedWord])
	if err != nil {
		return nil, fmt.Errorf("read unlearned words: %w", err)
	}
	return words, nil
}

func quietDayToConfirm(ctx context.Context, tx pgx.Tx, earliest, today time.Time) (time.Time, error) {
	var day time.Time
	err := tx.QueryRow(ctx, `
		SELECT coalesce(min(day::date), $1::date)
		FROM generate_series($1::date, $2::date, interval '1 day') day
		WHERE (SELECT count(*) FROM cards WHERE already_known AND due_on = day::date) < $3`,
		earliest, today.AddDate(0, 0, maxIntervalDays), knownConfirmedPerDay).Scan(&day)
	return day, err
}

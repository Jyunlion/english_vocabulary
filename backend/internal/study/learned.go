package study

import (
	"cmp"
	"context"
	"fmt"
	"slices"
	"strings"
	"time"

	"github.com/jackc/pgx/v5"
)

const (
	recentLearningDays  = 7
	oftenForgottenTimes = 2
	oftenForgottenLimit = 20
	lookalikePairLimit  = 10
)

type LearnedDay struct {
	Date  string         `json:"date"`
	Words []WordProgress `json:"words"`
}

type ForgottenWord struct {
	WordProgress
	Times int `json:"times"`
}

type LookalikeWord struct {
	WordProgress
	LooksLike string `json:"looksLike"`
}

type Learned struct {
	Today          string          `json:"today"`
	Days           []LearnedDay    `json:"days"`
	OftenForgotten []ForgottenWord `json:"oftenForgotten"`
	Lookalikes     []LookalikeWord `json:"lookalikes"`
	Recall         Recall          `json:"recall"`
	RecallBefore   Recall          `json:"recallBefore"`
	FirmCount      int             `json:"firmCount"`
	Upcoming       []DueDay        `json:"upcoming"`
}

type introduced struct {
	WordID int64
	On     time.Time
}

type forgotten struct {
	WordID int64
	Times  int
}

func (s *Service) Learned(ctx context.Context) (Learned, error) {
	recent, err := s.store.recentlyIntroduced(ctx, recentLearningDays)
	if err != nil {
		return Learned{}, err
	}
	often, err := s.store.oftenForgotten(ctx, oftenForgottenTimes, oftenForgottenLimit)
	if err != nil {
		return Learned{}, err
	}
	cards, err := s.store.cards(ctx)
	if err != nil {
		return Learned{}, err
	}
	ids := make([]int64, 0, len(recent)+len(often))
	for _, word := range recent {
		ids = append(ids, word.WordID)
	}
	for _, word := range often {
		ids = append(ids, word.WordID)
	}
	reviewed := []int64{}
	for id, card := range cards {
		if card.LastReviewedOn != nil {
			reviewed = append(reviewed, id)
		}
	}
	slices.SortFunc(reviewed, func(a, b int64) int {
		return cmp.Or(cards[b].LastReviewedOn.Compare(*cards[a].LastReviewedOn), cmp.Compare(a, b))
	})
	own, err := s.store.pairs(ctx)
	if err != nil {
		return Learned{}, err
	}
	own = pairsAmong(reviewed, own)
	unpaired := slices.DeleteFunc(slices.Clone(reviewed), func(id int64) bool { return len(partnersOf(id, own)) > 0 })
	found, err := s.book.LookalikePairs(ctx, slices.Concat(ids, unpaired), unpaired, lookalikePairLimit)
	if err != nil {
		return Learned{}, err
	}
	pairs := slices.Concat(own, found)
	for _, pair := range pairs {
		ids = append(ids, pair[:]...)
	}
	words, err := s.book.Words(ctx, ids)
	if err != nil {
		return Learned{}, err
	}
	progress := make(map[int64]WordProgress, len(words))
	for _, word := range words {
		progress[word.ID] = WordProgress{Word: word, Status: status(cards, word.ID)}
	}
	learned := Learned{Today: s.Today().Format(time.DateOnly), Days: []LearnedDay{}, OftenForgotten: []ForgottenWord{}}
	for _, word := range recent {
		date := word.On.Format(time.DateOnly)
		if last := len(learned.Days) - 1; last < 0 || learned.Days[last].Date != date {
			learned.Days = append(learned.Days, LearnedDay{Date: date})
		}
		day := &learned.Days[len(learned.Days)-1]
		day.Words = append(day.Words, progress[word.WordID])
	}
	for _, word := range often {
		learned.OftenForgotten = append(learned.OftenForgotten, ForgottenWord{WordProgress: progress[word.WordID], Times: word.Times})
	}
	learned.Lookalikes = lookalikeWords(pairs, progress)
	recallStart := s.Today().AddDate(0, 0, 1-recallDays)
	if learned.Recall, err = s.store.recall(ctx, recallStart, s.Today()); err != nil {
		return Learned{}, err
	}
	if learned.RecallBefore, err = s.store.recall(ctx, recallStart.AddDate(0, 0, -recallDays), recallStart.AddDate(0, 0, -1)); err != nil {
		return Learned{}, err
	}
	if learned.FirmCount, err = s.store.firmCount(ctx); err != nil {
		return Learned{}, err
	}
	learned.Upcoming, err = s.store.upcoming(ctx, s.Today(), upcomingDays)
	return learned, err
}

func lookalikeWords(pairs [][2]int64, progress map[int64]WordProgress) []LookalikeWord {
	words := []LookalikeWord{}
	listed := map[int64]bool{}
	for _, pair := range pairs {
		for _, id := range pair {
			if listed[id] {
				continue
			}
			listed[id] = true
			headwords := []string{}
			for _, partner := range partnersOf(id, pairs) {
				headwords = append(headwords, progress[partner].Headword)
			}
			words = append(words, LookalikeWord{WordProgress: progress[id], LooksLike: strings.Join(headwords, "、")})
		}
	}
	return words
}

func (s *Store) recentlyIntroduced(ctx context.Context, days int) ([]introduced, error) {
	rows, err := s.pool.Query(ctx, `
		SELECT word_id, introduced_on
		FROM cards JOIN words ON words.id = word_id JOIN sections ON sections.id = section_id
		WHERE introduced_on IN (SELECT DISTINCT introduced_on FROM cards ORDER BY introduced_on DESC LIMIT $1)
		ORDER BY introduced_on DESC, part, start_page, sections.ordinal, words.ordinal`, days)
	if err != nil {
		return nil, fmt.Errorf("list recently introduced words: %w", err)
	}
	return pgx.CollectRows(rows, pgx.RowToStructByPos[introduced])
}

func (s *Store) oftenForgotten(ctx context.Context, times, limit int) ([]forgotten, error) {
	rows, err := s.pool.Query(ctx, `
		SELECT word_id, count(*)
		FROM reviews JOIN cards USING (word_id)
		WHERE rating = 'forgot' AND stability < $1
		GROUP BY word_id HAVING count(*) >= $2
		ORDER BY count(*) DESC, max(reviewed_at) DESC, word_id
		LIMIT $3`, firmStability, times, limit)
	if err != nil {
		return nil, fmt.Errorf("list often forgotten words: %w", err)
	}
	return pgx.CollectRows(rows, pgx.RowToStructByPos[forgotten])
}

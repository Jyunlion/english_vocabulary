package study

import (
	"cmp"
	"context"
	"fmt"
	"slices"
	"strings"
	"time"

	"github.com/jackc/pgx/v5"

	"github.com/Jyunlion/english_vocabulary/backend/internal/book"
)

const (
	recentLearningDays  = 7
	oftenForgottenDays  = 2
	oftenForgottenLimit = 20
	lookalikePairLimit  = 10
	nearSynonymLimit    = 10
	exerciseLimit       = 20
	latelyDays          = 7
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
	Today           string           `json:"today"`
	Days            []LearnedDay     `json:"days"`
	OftenForgotten  []ForgottenWord  `json:"oftenForgotten"`
	Lookalikes      []LookalikeWord  `json:"lookalikes"`
	NearSynonyms    []WordProgress   `json:"nearSynonyms"`
	Patterns        []WordProgress   `json:"patterns"`
	WordForms       []WordProgress   `json:"wordForms"`
	Collocations    []WordProgress   `json:"collocations"`
	ForgottenLately []ForgottenWord  `json:"forgottenLately"`
	ForgottenCount  int              `json:"forgottenLatelyCount"`
	SectionsLately  []LearnedSection `json:"sectionsLately"`
	Recall          Recall           `json:"recall"`
	RecallBefore    Recall           `json:"recallBefore"`
	FirmCount       int              `json:"firmCount"`
	FirstWeek       *FirstWeek       `json:"firstWeek,omitempty"`
	Upcoming        []DueDay         `json:"upcoming"`
}

type LearnedSection struct {
	ID    int64  `json:"id"`
	Affix string `json:"affix"`
	Count int    `json:"count"`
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
	often, err := s.store.oftenForgotten(ctx, oftenForgottenDays, oftenForgottenLimit)
	if err != nil {
		return Learned{}, err
	}
	weekStart := s.Today().AddDate(0, 0, 1-latelyDays)
	lately, err := s.store.forgottenSince(ctx, weekStart, forgottenForStories)
	if err != nil {
		return Learned{}, err
	}
	forgottenCount := len(lately)
	lately = lately[:min(forgottenCount, oftenForgottenLimit)]
	cards, err := s.store.cards(ctx)
	if err != nil {
		return Learned{}, err
	}
	ids := make([]int64, 0, len(recent)+len(often))
	for _, word := range recent {
		ids = append(ids, word.WordID)
	}
	for _, word := range slices.Concat(often, lately) {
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
	nearSynonyms, err := s.book.NearSynonymsAmong(ctx, reviewed, nearSynonymLimit)
	if err != nil {
		return Learned{}, err
	}
	withPatterns, err := s.book.WordsWithPatterns(ctx, reviewed, exerciseLimit)
	if err != nil {
		return Learned{}, err
	}
	withForms, err := s.book.WordsWithForms(ctx, reviewed, exerciseLimit)
	if err != nil {
		return Learned{}, err
	}
	withCollocations, err := s.book.WordsWithCollocations(ctx, reviewed, exerciseLimit)
	if err != nil {
		return Learned{}, err
	}
	ids = slices.Concat(ids, nearSynonyms, withPatterns, withForms, withCollocations)
	standings, err := s.standings(ctx)
	if err != nil {
		return Learned{}, err
	}
	words, err := s.book.Words(ctx, ids)
	if err != nil {
		return Learned{}, err
	}
	progress := make(map[int64]WordProgress, len(words))
	for _, word := range words {
		progress[word.ID] = standings.of(word)
	}
	learned := Learned{Today: s.Today().Format(time.DateOnly), ForgottenCount: forgottenCount, Days: []LearnedDay{}, OftenForgotten: []ForgottenWord{}, ForgottenLately: []ForgottenWord{}, NearSynonyms: []WordProgress{}, Patterns: []WordProgress{}, WordForms: []WordProgress{}, Collocations: []WordProgress{}}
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
	for _, word := range lately {
		learned.ForgottenLately = append(learned.ForgottenLately, ForgottenWord{WordProgress: progress[word.WordID], Times: word.Times})
	}
	if learned.SectionsLately, err = s.store.sectionsLearnedSince(ctx, weekStart); err != nil {
		return Learned{}, err
	}
	learned.Lookalikes = lookalikeWords(pairs, progress)
	for _, id := range nearSynonyms {
		learned.NearSynonyms = append(learned.NearSynonyms, progress[id])
	}
	for _, id := range withPatterns {
		learned.Patterns = append(learned.Patterns, progress[id])
	}
	for _, id := range withForms {
		learned.WordForms = append(learned.WordForms, progress[id])
	}
	for _, id := range withCollocations {
		learned.Collocations = append(learned.Collocations, progress[id])
	}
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
	if learned.FirstWeek, err = s.store.firstWeek(ctx, s.Today()); err != nil {
		return Learned{}, err
	}
	if learned.Upcoming, err = s.store.upcoming(ctx, s.Today(), upcomingDays); err != nil {
		return Learned{}, err
	}
	settings, err := s.store.settings(ctx)
	if err != nil {
		return Learned{}, err
	}
	learned.Upcoming = inRounds(learned.Upcoming, settings.reviewsPerRound)
	return learned, nil
}

func inRounds(days []DueDay, reviewsPerRound int) []DueDay {
	waiting := 0
	spread := make([]DueDay, len(days))
	for i, day := range days {
		waiting += day.Count
		spread[i] = DueDay{Date: day.Date, Count: min(waiting, reviewsPerRound)}
		waiting -= spread[i].Count
	}
	return spread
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

func (s *Store) oftenForgotten(ctx context.Context, days, limit int) ([]forgotten, error) {
	rows, err := s.pool.Query(ctx, `
		SELECT word_id, count(DISTINCT reviewed_on)
		FROM reviews JOIN cards USING (word_id)
		WHERE rating = 'forgot' AND stability < $1
		GROUP BY word_id HAVING count(DISTINCT reviewed_on) >= $2
		ORDER BY count(DISTINCT reviewed_on) DESC, max(reviewed_at) DESC, word_id
		LIMIT $3`, firmStability, days, limit)
	if err != nil {
		return nil, fmt.Errorf("list often forgotten words: %w", err)
	}
	return pgx.CollectRows(rows, pgx.RowToStructByPos[forgotten])
}

func (s *Store) forgottenSince(ctx context.Context, since time.Time, limit int) ([]forgotten, error) {
	rows, err := s.pool.Query(ctx, `
		SELECT min(word_id), count(DISTINCT reviewed_on)
		FROM reviews JOIN words ON words.id = word_id
		WHERE rating = 'forgot' AND reviewed_on >= $1 AND prior_last_reviewed_on < reviewed_on
		GROUP BY lower(headword) ORDER BY count(DISTINCT reviewed_on) DESC, max(reviewed_at) DESC
		LIMIT $2`, since, limit)
	if err != nil {
		return nil, fmt.Errorf("list recently forgotten words: %w", err)
	}
	return pgx.CollectRows(rows, pgx.RowToStructByPos[forgotten])
}

func (s *Store) headwordsForgottenSince(ctx context.Context, since time.Time) ([]string, error) {
	rows, err := s.pool.Query(ctx, `
		SELECT DISTINCT lower(headword)
		FROM reviews JOIN words ON words.id = word_id
		WHERE rating = 'forgot' AND reviewed_on >= $1 AND prior_last_reviewed_on < reviewed_on`, since)
	if err != nil {
		return nil, fmt.Errorf("list headwords forgotten lately: %w", err)
	}
	return pgx.CollectRows(rows, pgx.RowTo[string])
}

func (s *Store) sectionsLearnedSince(ctx context.Context, since time.Time) ([]LearnedSection, error) {
	rows, err := s.pool.Query(ctx, `
		SELECT sections.id, affix, count(*)
		FROM cards JOIN words ON words.id = word_id JOIN sections ON sections.id = section_id
		WHERE introduced_on >= $1 AND part <> $2 AND NOT already_known
		GROUP BY sections.id ORDER BY part, start_page, sections.ordinal`, since, book.AlphabeticalPart)
	if err != nil {
		return nil, fmt.Errorf("list recently learned sections: %w", err)
	}
	return pgx.CollectRows(rows, pgx.RowToStructByPos[LearnedSection])
}

package study

import (
	"cmp"
	"context"
	"fmt"
	"math"
	"slices"
	"time"

	"github.com/jackc/pgx/v5"

	"github.com/Jyunlion/english_vocabulary/backend/internal/concurrent"
)

const (
	farthestProjectedDay = 1095
	memoryQualityDays    = 90
	assumedReviews       = 100.0
	assumedNewWords      = 30.0
	worstMemoryQuality   = 0.7
	steadyFromDay        = 60
	steadyDays           = 30
	moreReviews          = 10
	mostReviewsPerRound  = 50
	noticeablyLater      = 1.15
	stepsPerNewWord      = 2
	daysInWeek           = 7
)

var (
	newPerDayOptions       = []int{5, 10, 15, 20, 30}
	reviewsPerRoundOptions = []int{20, 30, 40, 50}
)

type projection struct {
	today      time.Time
	cards      []card
	settings   settings
	memory     float64
	attendance float64
	effort     effort
	reviewsNow int
	newNow     int
	unseen     int
	fresh      int
	knownShare float64
	target     int
}

type FinishOption struct {
	Count           int  `json:"count"`
	Days            int  `json:"days"`
	LearnedByTarget *int `json:"learnedByTarget,omitempty"`
	DaysToCatchUp   *int `json:"daysToCatchUp,omitempty"`
}

type FinishOptions struct {
	NewPerDay       []FinishOption `json:"newPerDay"`
	ReviewsPerRound []FinishOption `json:"reviewsPerRound"`
	Both            *FinishPair    `json:"both,omitempty"`
}

type FinishPair struct {
	NewPerDay       int `json:"newPerDay"`
	ReviewsPerRound int `json:"reviewsPerRound"`
	Days            int `json:"days"`
}

const RecentPace = 0

func (s *Service) FinishOptions(ctx context.Context, daysPerWeek float64, target time.Time) (FinishOptions, error) {
	p, err := s.plan(ctx, s.Today())
	if err != nil {
		return FinishOptions{}, err
	}
	current, err := s.projection(ctx, p)
	if err != nil {
		return FinishOptions{}, err
	}
	if daysPerWeek == RecentPace {
		if current, err = s.atRecentPace(ctx, p, current); err != nil {
			return FinishOptions{}, err
		}
	} else {
		current.attendance = daysPerWeek / daysInWeek
	}
	if !target.IsZero() {
		current.target = daysBetween(p.today, target)
	}
	words := 0
	for _, section := range p.sections {
		words += len(section.WordIDs)
	}
	options := FinishOptions{}
	for _, count := range withChosen(newPerDayOptions, current.settings.newPerDay) {
		other := current
		other.settings.newPerDay = count
		options.NewPerDay = append(options.NewPerDay, other.option(count, words))
	}
	for _, count := range withChosen(reviewsPerRoundOptions, current.settings.reviewsPerRound) {
		other := current
		other.settings.reviewsPerRound = count
		option := other.option(count, words)
		other.attendance, other.effort = 1, effort{}
		catchUp := other.forecast().daysToCatchUp
		option.DaysToCatchUp = &catchUp
		options.ReviewsPerRound = append(options.ReviewsPerRound, option)
	}
	finishesInTime := func(option FinishOption) bool { return option.Days > 0 && option.Days < current.target }
	if current.target > 0 && !slices.ContainsFunc(slices.Concat(options.NewPerDay, options.ReviewsPerRound), finishesInTime) {
		options.Both = current.smallestPairInTime()
	}
	return options, nil
}

func (s *Service) atRecentPace(ctx context.Context, p plan, projected projection) (projection, error) {
	var recalls []dailyRecall
	var known map[int64]bool
	var studyDays []time.Time
	err := concurrent.Run(ctx,
		concurrent.IntoWith(&recalls, s.store.dailyRecalls, p.today.AddDate(0, 0, -paceDays)),
		concurrent.Into(&known, s.store.knownWordIDs),
		concurrent.Into(&studyDays, s.store.studyDays),
	)
	if err != nil {
		return projection{}, err
	}
	active, days := recentAttendance(studyDays, p.today)
	recent := p.recentEffort(recalls, known, studyDays)
	if days >= enoughPaceDays && active > 0 && (active < days || recent.unfinishedDays > 0) {
		projected.attendance, projected.effort = float64(active)/float64(days), recent
	}
	return projected, nil
}

func withChosen(options []int, chosen int) []int {
	if chosen == 0 || slices.Contains(options, chosen) {
		return options
	}
	all := append(slices.Clone(options), chosen)
	slices.Sort(all)
	return all
}

func (p projection) smallestPairInTime() *FinishPair {
	var pairs []FinishPair
	for _, words := range newPerDayOptions {
		for _, reviews := range reviewsPerRoundOptions {
			if words > p.settings.newPerDay && reviews > p.settings.reviewsPerRound {
				pairs = append(pairs, FinishPair{NewPerDay: words, ReviewsPerRound: reviews})
			}
		}
	}
	slices.SortStableFunc(pairs, func(a, b FinishPair) int { return cmp.Compare(a.steps(), b.steps()) })
	var last *FinishPair
	for _, pair := range pairs {
		p.settings.newPerDay, p.settings.reviewsPerRound = pair.NewPerDay, pair.ReviewsPerRound
		if pair.Days = p.daysToFinish(); pair.Days == 0 {
			return nil
		}
		last = &pair
		if pair.Days < p.target {
			break
		}
	}
	return last
}

func (p FinishPair) steps() int {
	return p.ReviewsPerRound + p.NewPerDay*stepsPerNewWord
}

func (p projection) option(count, words int) FinishOption {
	if p.unseen == 0 || p.settings.newPerDay == 0 {
		return FinishOption{Count: count}
	}
	projected := p.forecast()
	option := FinishOption{Count: count, Days: projected.daysToFinish}
	if p.target > 0 {
		learned := words - projected.unseenByTarget
		option.LearnedByTarget = &learned
	}
	return option
}

func (s *Service) projection(ctx context.Context, p plan) (projection, error) {
	projected := projection{today: p.today, settings: p.chosen, reviewsNow: p.reviewsExpected(), newNow: len(p.newWords), attendance: 1}
	var known map[int64]bool
	err := concurrent.Run(ctx,
		func(ctx context.Context) (err error) {
			projected.cards, projected.unseen, projected.fresh, err = s.store.distinctCards(ctx)
			return err
		},
		concurrent.Into(&known, s.store.knownWordIDs),
		concurrent.IntoWith(&projected.memory, s.store.memoryQuality, p.today.AddDate(0, 0, -memoryQualityDays)),
	)
	if err != nil {
		return projection{}, err
	}
	projected.knownShare = p.shareKnownAhead(known)
	return projected, nil
}

func (s *Store) distinctCards(ctx context.Context) (cards []card, unseen, fresh int, err error) {
	rows, err := s.pool.Query(ctx, `
		SELECT DISTINCT ON (lower(headword)) word_id, introduced_on, due_on, stability, difficulty, last_reviewed_on
		FROM cards JOIN words ON words.id = word_id
		ORDER BY lower(headword), last_reviewed_on DESC NULLS LAST, word_id`)
	if err != nil {
		return nil, 0, 0, fmt.Errorf("list distinct cards: %w", err)
	}
	if cards, err = pgx.CollectRows(rows, pgx.RowToStructByPos[card]); err != nil {
		return nil, 0, 0, fmt.Errorf("read distinct cards: %w", err)
	}
	err = s.pool.QueryRow(ctx, `
		SELECT count(*) FILTER (WHERE word_id IS NULL), count(DISTINCT lower(headword)) - $1::int
		FROM words LEFT JOIN cards ON word_id = id`, len(cards)).Scan(&unseen, &fresh)
	if err != nil {
		return nil, 0, 0, fmt.Errorf("count unseen words: %w", err)
	}
	return cards, unseen, fresh, nil
}

func (s *Store) memoryQuality(ctx context.Context, since time.Time) (float64, error) {
	rows, err := s.pool.Query(ctx, `
		SELECT prior_stability, prior_last_reviewed_on, reviewed_on, rating <> $2
		FROM reviews WHERE reviewed_on >= $1 AND prior_last_reviewed_on < reviewed_on`, since, Forgot)
	if err != nil {
		return 0, fmt.Errorf("list recent reviews: %w", err)
	}
	var stability, expected, remembered float64
	var last, reviewed time.Time
	var recalled bool
	_, err = pgx.ForEachRow(rows, []any{&stability, &last, &reviewed, &recalled}, func() error {
		expected += card{Stability: stability, LastReviewedOn: &last}.recallChance(reviewed)
		if recalled {
			remembered++
		}
		return nil
	})
	if err != nil {
		return 0, fmt.Errorf("read recent reviews: %w", err)
	}
	return min(max((remembered+assumedReviews)/(expected+assumedReviews), worstMemoryQuality), 1), nil
}

type forecast struct {
	daysToFinish   int
	daysToCatchUp  int
	steadyReviews  int
	unseenByTarget int
}

func (p projection) daysToFinish() int {
	if p.unseen == 0 || p.settings.newPerDay == 0 {
		return 0
	}
	return p.forecast().daysToFinish
}

func (p projection) daysSavedByReviews(daysToFinish int) int {
	p.settings.reviewsPerRound += moreReviews
	if p.settings.reviewsPerRound > mostReviewsPerRound || daysToFinish >= farthestProjectedDay || !p.isSlowed(daysToFinish) {
		return 0
	}
	return max(daysToFinish-p.daysToFinish(), 0)
}

func (p projection) isSlowed(daysToFinish int) bool {
	return p.settings.newPerDay > 0 && float64(daysToFinish) > noticeablyLater*float64(p.unseen)/float64(p.settings.newPerDay)
}

func (p projection) forecast() forecast {
	projected := forecast{daysToFinish: farthestProjectedDay, daysToCatchUp: farthestProjectedDay, unseenByTarget: p.unseen}
	hasFinished := p.unseen == 0
	if hasFinished || p.settings.newPerDay == 0 {
		projected.daysToFinish = 0
	}
	cards := slices.Clone(p.cards)
	for i := range cards {
		if cards[i].LastReviewedOn == nil {
			cards[i] = cards[i].after(Recalled, p.today)
		}
	}
	freshShare := float64(p.fresh) / float64(max(p.unseen, 1))
	forgetting, added, known, attended := 0.0, 0.0, 0.0, 1-p.attendance
	short := 0.0
	steadyTotal := 0
	for day := range farthestProjectedDay {
		if attended += p.attendance; attended < 1 {
			continue
		}
		attended--
		today := p.today.AddDate(0, 0, day)
		due, dueCount := mostForgotten(cards, today, max(p.settings.reviewsPerRound, p.reviewsNow))
		reviews, introduced := min(dueCount, p.settings.reviewsPerRound), newWordGoal(p.settings, dueCount, p.unseen)
		if day == 0 {
			reviews, introduced = min(dueCount, p.reviewsNow), p.newNow
		}
		if short += p.effort.shortDaysShare; short >= 1 {
			short--
			reviews, introduced = p.effort.onShortDay(reviews, introduced)
		}
		if dueCount == reviews {
			projected.daysToCatchUp = min(projected.daysToCatchUp, day)
		}
		if day >= steadyFromDay && day < steadyFromDay+steadyDays {
			steadyTotal += reviews
		}
		for _, i := range due[:reviews] {
			forgetting += 1 - p.memory*cards[i].recallChance(today)
			if forgetting >= 1 {
				forgetting--
				cards[i] = cards[i].after(Forgot, today)
			}
			cards[i] = cards[i].after(Recalled, today)
		}
		introduced = min(int(math.Round(float64(introduced)/(1-p.knownShare))), p.unseen)
		p.unseen -= introduced
		if day < p.target {
			projected.unseenByTarget = p.unseen
		}
		if p.unseen == 0 {
			projected.daysToFinish = min(projected.daysToFinish, day)
		}
		isSteadyKnown := !hasFinished || day >= steadyFromDay+steadyDays-1
		projected.steadyReviews = int(math.Round(float64(steadyTotal) / steadyDays))
		if projected.daysToFinish < farthestProjectedDay && projected.daysToCatchUp < farthestProjectedDay && isSteadyKnown {
			return projected
		}
		for added += float64(introduced) * freshShare; added >= 1; added-- {
			rating := Recalled
			if known += p.knownShare; known >= 1 {
				known--
				rating = Easy
			}
			cards = append(cards, card{}.after(rating, today))
		}
	}
	return projected
}

func recentAttendance(activeDays []time.Time, today time.Time) (attended, days int) {
	if len(activeDays) == 0 {
		return 0, 0
	}
	start := today.AddDate(0, 0, -paceDays)
	if first := slices.MinFunc(activeDays, time.Time.Compare); first.After(start) {
		start = first
	}
	for _, day := range activeDays {
		if !day.Before(start) && day.Before(today) {
			attended++
		}
	}
	return attended, daysBetween(start, today)
}

type waitingCard struct {
	index      int
	isPromised bool
	overdue    float64
}

func compareUrgency(a, b waitingCard) int {
	if a.isPromised != b.isPromised {
		if a.isPromised {
			return -1
		}
		return 1
	}
	return cmp.Compare(b.overdue, a.overdue)
}

func mostForgotten(cards []card, today time.Time, limit int) (indexes []int, dueCount int) {
	first := make([]waitingCard, 0, limit+1)
	for i := range cards {
		if cards[i].DueOn.After(today) {
			continue
		}
		dueCount++
		waiting := waitingCard{index: i, isPromised: daysBetween(*cards[i].LastReviewedOn, cards[i].DueOn) <= promisedDays, overdue: cards[i].overdue(today)}
		if place, _ := slices.BinarySearchFunc(first, waiting, compareUrgency); place < limit {
			first = slices.Insert(first, place, waiting)
			first = first[:min(len(first), limit)]
		}
	}
	indexes = make([]int, len(first))
	for i := range first {
		indexes[i] = first[i].index
	}
	return indexes, dueCount
}

func (c card) overdue(today time.Time) float64 {
	return today.Sub(*c.LastReviewedOn).Hours() / math.Max(c.Stability, 0.1)
}

func (c card) recallChance(today time.Time) float64 {
	elapsed := float64(max(0, daysBetween(*c.LastReviewedOn, today)))
	params := memoryModel
	return params.ForgettingCurve(elapsed, math.Max(c.Stability, 0.1))
}

package study

import (
	"math"
	"time"

	"github.com/open-spaced-repetition/go-fsrs/v4"
)

const (
	dayStartHour     = 4
	desiredRetention = 0.85
	maxIntervalDays  = 365
	lastWords        = 100
	firmIntervalDays = 21
	gainDays         = 7
	monthlyGainDays  = 30
	overcomeMisses   = 2
	noNewWordsRounds = 5
	fewestNewWords   = 3
	longBreakDays    = 7
	missesPerDay     = 3
)

var memoryModel = fsrs.DefaultParam()

var firmStability = stabilityFor(firmIntervalDays)

func stabilityFor(intervalDays float64) float64 {
	params := memoryModel
	first := params.NextState(nil, desiredRetention, 0, fsrs.Good)
	return (intervalDays - 0.5) * first.Memory.Stability / first.Interval
}

type Rating string

const (
	Forgot   Rating = "forgot"
	Recalled Rating = "recalled"
	Easy     Rating = "easy"
)

var grades = map[Rating]fsrs.Rating{
	Forgot:   fsrs.Again,
	Recalled: fsrs.Good,
	Easy:     fsrs.Easy,
}

func (r Rating) Valid() bool {
	_, ok := grades[r]
	return ok
}

type card struct {
	WordID         int64
	IntroducedOn   time.Time
	DueOn          time.Time
	Stability      float64
	Difficulty     float64
	LastReviewedOn *time.Time
}

type NextReview struct {
	Recalled int `json:"recalled"`
	Easy     int `json:"easy"`
}

func (c card) nextReview(today time.Time) NextReview {
	return NextReview{
		Recalled: daysBetween(today, c.after(Recalled, today).DueOn),
		Easy:     daysBetween(today, c.after(Easy, today).DueOn),
	}
}

func (c card) after(rating Rating, today time.Time) card {
	params := memoryModel
	var memory *fsrs.MemoryState
	var elapsed uint64
	var promised int
	if c.LastReviewedOn != nil {
		memory = &fsrs.MemoryState{Stability: c.Stability, Difficulty: c.Difficulty}
		elapsed = uint64(max(0, daysBetween(*c.LastReviewedOn, today)))
		promised = daysBetween(*c.LastReviewedOn, c.DueOn)
	}
	next := params.NextState(memory, desiredRetention, elapsed, grades[rating])
	c.Stability, c.Difficulty = next.Memory.Stability, next.Memory.Difficulty
	c.LastReviewedOn = &today
	c.DueOn = today
	if rating != Forgot {
		days := min(max(int(math.Round(next.Interval)), 1), maxIntervalDays)
		if promised >= 1 && elapsed >= uint64(promised) {
			days = min(max(days, promised+1), maxIntervalDays)
		}
		c.DueOn = today.AddDate(0, 0, days)
	}
	return c
}

type settings struct {
	newPerDay       int
	reviewsPerRound int
}

type amounts struct {
	onDay     settings
	chosen    settings
	changedOn *time.Time
}

type examPlan struct {
	targetOn    *time.Time
	daysPerWeek *int
}

func newWordGoal(s settings, backlog, unseen int) int {
	tooMany := noNewWordsRounds * s.reviewsPerRound
	if unseen <= lastWords && backlog < tooMany {
		return s.newPerDay
	}
	most := tooMany - s.reviewsPerRound
	room := min(max(tooMany-backlog, 0), most)
	return max(int(math.Ceil(float64(s.newPerDay*room)/float64(most))), min(fewestNewWords, s.newPerDay))
}

func easedAfterBreak(goal, daysAway, backlog int) int {
	if daysAway < longBreakDays || backlog <= goal {
		return goal
	}
	return min(goal, fewestNewWords)
}

func studyDay(now time.Time, zone *time.Location) time.Time {
	local := now.In(zone).Add(-dayStartHour * time.Hour)
	return time.Date(local.Year(), local.Month(), local.Day(), 0, 0, 0, 0, time.UTC)
}

func (c card) isPromised() bool {
	return c.LastReviewedOn != nil && daysBetween(*c.LastReviewedOn, c.DueOn) <= promisedDays
}

func daysBetween(from, to time.Time) int {
	return int(math.Round(to.Sub(from).Hours() / 24))
}

func streak(activeDays []time.Time, today time.Time) int {
	active := make(map[time.Time]bool, len(activeDays))
	for _, day := range activeDays {
		active[day.UTC()] = true
	}
	day := today
	if !active[day] {
		day = day.AddDate(0, 0, -1)
	}
	count := 0
	for active[day] {
		count++
		day = day.AddDate(0, 0, -1)
	}
	return count
}

func backupOverdue(lastBackup *time.Time, activeDays []time.Time, today time.Time) bool {
	since := lastBackup
	for i := range activeDays {
		if lastBackup == nil && (since == nil || activeDays[i].Before(*since)) {
			since = &activeDays[i]
		}
	}
	return since != nil && !today.Before(since.AddDate(0, 0, backupReminderDays))
}

package study

import (
	"testing"
	"time"
)

func TestProjectionCountsTheReviewsThatSlowNewWordsDown(t *testing.T) {
	today := time.Date(2026, 3, 10, 0, 0, 0, 0, time.UTC)
	start := func(perDay, unseen int) projection {
		return projection{today: today, settings: settings{perDay, 30}, memory: 1, attendance: 1, newNow: min(perDay, unseen), unseen: unseen, fresh: unseen}
	}
	for _, tc := range []struct {
		name     string
		plan     projection
		from, to int
	}{
		{"nothing left", start(10, 0), 0, 0},
		{"no new words", start(0, 50), 0, 0},
		{"finished today", start(10, 10), 0, 0},
		{"a short list has no backlog", start(10, 50), 4, 4},
		{"the whole book", start(10, 1898), 210, 260},
		{"the whole book slowly", start(5, 1898), 370, 420},
	} {
		if got := tc.plan.daysToFinish(); got < tc.from || got > tc.to {
			t.Errorf("%s: got %d days, want %d to %d", tc.name, got, tc.from, tc.to)
		}
	}
}

func TestBothAmountsAreRaisedWhenThatIsWhatItTakes(t *testing.T) {
	today := time.Date(2026, 3, 10, 0, 0, 0, 0, time.UTC)
	current := projection{today: today, settings: settings{10, 30}, memory: 1, attendance: 1, newNow: 10, unseen: 1898, fresh: 1709}
	largest := current
	largest.settings = settings{30, 50}
	fastest := largest.daysToFinish()

	current.target = fastest + 20
	pair := current.smallestPairInTime()
	if pair == nil || pair.Days >= current.target || pair.NewPerDay <= 10 || pair.ReviewsPerRound <= 30 || pair.steps() >= 110 {
		t.Fatalf("got %+v, want less than 30 and 50 within %d days", pair, current.target)
	}
	current.target = 10
	if pair := current.smallestPairInTime(); pair == nil || *pair != (FinishPair{NewPerDay: 30, ReviewsPerRound: 50, Days: fastest}) {
		t.Fatalf("got %+v, want the largest amounts and %d days", pair, fastest)
	}
	if pair := largest.smallestPairInTime(); pair != nil {
		t.Fatalf("got %+v from the largest amounts", pair)
	}
}

func TestProjectionStartsAfterTheWordsLearnedToday(t *testing.T) {
	today := time.Date(2026, 3, 10, 0, 0, 0, 0, time.UTC)
	done := projection{today: today, settings: settings{10, 30}, memory: 1, attendance: 1, unseen: 20, fresh: 20}
	if got := done.daysToFinish(); got != 2 {
		t.Fatalf("got %d days", got)
	}
}

func TestRepeatedWordsAddNoReviewsToTheProjection(t *testing.T) {
	today := time.Date(2026, 3, 10, 0, 0, 0, 0, time.UTC)
	all := projection{today: today, settings: settings{20, 30}, memory: 1, attendance: 1, newNow: 20, unseen: 1800, fresh: 1800}
	repeated := all
	repeated.fresh = 900
	if slow, fast := all.daysToFinish(), repeated.daysToFinish(); fast >= slow {
		t.Fatalf("got %d days with repeats and %d without", fast, slow)
	}
}

func TestMoreReviewsPerRoundFinishSooner(t *testing.T) {
	today := time.Date(2026, 3, 10, 0, 0, 0, 0, time.UTC)
	days := func(perRound int) int {
		return projection{today: today, settings: settings{10, perRound}, memory: 1, attendance: 1, newNow: 10, unseen: 1898, fresh: 1709}.daysToFinish()
	}
	if small, usual, large := days(20), days(30), days(50); small <= usual || usual <= large {
		t.Fatalf("got %d, %d and %d days", small, usual, large)
	}
}

func TestForgettingMoreThanExpectedTakesLonger(t *testing.T) {
	today := time.Date(2026, 3, 10, 0, 0, 0, 0, time.UTC)
	days := func(memory float64) int {
		return projection{today: today, settings: settings{10, 40}, memory: memory, attendance: 1, newNow: 10, unseen: 1898, fresh: 1709}.daysToFinish()
	}
	if usual, forgetful := days(1), days(0.93); forgetful <= usual || forgetful == farthestProjectedDay {
		t.Fatalf("got %d and %d days", usual, forgetful)
	}
	if got := days(0.7); got < days(0.93) || got == farthestProjectedDay {
		t.Fatalf("got %d days", got)
	}
}

func TestSkippingDaysTakesLonger(t *testing.T) {
	today := time.Date(2026, 3, 10, 0, 0, 0, 0, time.UTC)
	days := func(attendance float64) int {
		return projection{today: today, settings: settings{10, 40}, memory: 1, attendance: attendance, newNow: 10, unseen: 100, fresh: 100}.daysToFinish()
	}
	if daily, halfTheDays := days(1), days(0.5); daily != 9 || halfTheDays != 18 {
		t.Fatalf("got %d and %d days", daily, halfTheDays)
	}
}

func TestKnowingSomeOfTheWordsFinishesSooner(t *testing.T) {
	today := time.Date(2026, 3, 10, 0, 0, 0, 0, time.UTC)
	days := func(knownShare float64) int {
		return projection{today: today, settings: settings{10, 40}, memory: 1, attendance: 1, newNow: 10, unseen: 1898, fresh: 1709, knownShare: knownShare}.daysToFinish()
	}
	if none, third := days(0), days(0.3); third >= none*8/10 {
		t.Fatalf("got %d and %d days", none, third)
	}
}

func TestTheBacklogIsClearedSoonerWithLongerRounds(t *testing.T) {
	today := time.Date(2026, 3, 10, 0, 0, 0, 0, time.UTC)
	last := today.AddDate(0, 0, -20)
	cards := make([]card, 200)
	for i := range cards {
		cards[i] = card{IntroducedOn: last, DueOn: today, Stability: 10, Difficulty: 5, LastReviewedOn: &last}
	}
	days := func(perRound, unseen int) int {
		return projection{today: today, cards: cards, settings: settings{10, perRound}, memory: 1, attendance: 1, reviewsNow: perRound, unseen: unseen, fresh: unseen}.forecast().daysToCatchUp
	}
	if none := days(200, 100); none != 0 {
		t.Fatalf("got %d days without a backlog", none)
	}
	if long, short, finished := days(50, 100), days(30, 100), days(30, 0); long == 0 || short <= long || finished == 0 || finished > short {
		t.Fatalf("got %d, %d and %d days", long, short, finished)
	}
}

func TestTheProjectionTellsHowManyWordsAreLeftBeforeADay(t *testing.T) {
	today := time.Date(2026, 3, 10, 0, 0, 0, 0, time.UTC)
	start := projection{today: today, settings: settings{10, 30}, memory: 1, attendance: 1, newNow: 10, unseen: 50, fresh: 50}
	for target, left := range map[int]int{1: 40, 3: 20, 5: 0, 60: 0} {
		start.target = target
		if got := start.forecast().unseenByTarget; got != left {
			t.Errorf("%d words are left before day %d, want %d", got, target, left)
		}
	}
	start.target = 3
	if got := start.option(10, 80); got.LearnedByTarget == nil || *got.LearnedByTarget != 60 {
		t.Errorf("got %+v", got)
	}
}

func TestReviewsGetFewerOnceEveryWordIsLearned(t *testing.T) {
	today := time.Date(2026, 3, 10, 0, 0, 0, 0, time.UTC)
	cards := make([]card, 600)
	for i := range cards {
		cards[i] = card{}.after(Recalled, today.AddDate(0, 0, -i/20))
	}
	projected := projection{today: today, cards: cards, settings: settings{10, 40}, memory: 1, attendance: 1, reviewsNow: 40}.forecast()
	if projected.steadyReviews == 0 || projected.steadyReviews >= 40 {
		t.Fatalf("got %d reviews a day", projected.steadyReviews)
	}
}

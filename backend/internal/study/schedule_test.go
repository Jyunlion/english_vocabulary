package study

import (
	"testing"
	"time"
)

var today = time.Date(2026, 3, 10, 0, 0, 0, 0, time.UTC)

func TestStudyDayStartsAtFour(t *testing.T) {
	zone := time.FixedZone("Taipei", 8*60*60)
	cases := map[time.Time]string{
		time.Date(2026, 3, 11, 3, 59, 0, 0, zone): "2026-03-10",
		time.Date(2026, 3, 11, 4, 0, 0, 0, zone):  "2026-03-11",
	}
	for now, want := range cases {
		if got := studyDay(now, zone).Format(time.DateOnly); got != want {
			t.Errorf("%s: got %s, want %s", now, got, want)
		}
	}
}

func TestForgottenWordStaysDueToday(t *testing.T) {
	c := card{}.after(Forgot, today)
	if !c.DueOn.Equal(today) {
		t.Fatalf("due %s", c.DueOn)
	}
}

func TestIntervalsGrowWithRecall(t *testing.T) {
	first := card{}.after(Recalled, today)
	second := first.after(Recalled, first.DueOn)
	firstGap, secondGap := daysBetween(today, first.DueOn), daysBetween(first.DueOn, second.DueOn)
	if firstGap < 1 || secondGap <= firstGap {
		t.Fatalf("gaps %d then %d", firstGap, secondGap)
	}
	easy := card{}.after(Easy, today)
	if !easy.DueOn.After(first.DueOn) {
		t.Fatalf("easy due %s, recalled due %s", easy.DueOn, first.DueOn)
	}
	lapsed := second.after(Forgot, second.DueOn).after(Recalled, second.DueOn)
	if gap := daysBetween(second.DueOn, lapsed.DueOn); gap < 1 || gap >= secondGap {
		t.Fatalf("gap after forgetting %d, before %d", gap, secondGap)
	}
}

func TestIntervalIsCapped(t *testing.T) {
	last := today.AddDate(-2, 0, 0)
	c := card{Stability: 5000, Difficulty: 1, LastReviewedOn: &last}.after(Easy, today)
	if gap := daysBetween(today, c.DueOn); gap != maxIntervalDays {
		t.Fatalf("gap %d", gap)
	}
}

func TestStreak(t *testing.T) {
	day := func(ago int) time.Time { return today.AddDate(0, 0, -ago) }
	cases := []struct {
		name string
		days []time.Time
		want int
	}{
		{"never studied", nil, 0},
		{"today only", []time.Time{day(0)}, 1},
		{"today not done yet", []time.Time{day(1), day(2)}, 2},
		{"gap ends streak", []time.Time{day(0), day(1), day(3)}, 2},
		{"missed yesterday", []time.Time{day(2), day(3)}, 0},
	}
	for _, c := range cases {
		if got := streak(c.days, today); got != c.want {
			t.Errorf("%s: got %d, want %d", c.name, got, c.want)
		}
	}
}

func TestNewWordGoalFollowsTheBacklog(t *testing.T) {
	for _, tc := range []struct{ perDay, perRound, backlog, want int }{
		{10, 30, 0, 10}, {10, 30, 30, 10}, {10, 30, 31, 10}, {10, 30, 90, 5}, {10, 30, 149, 3}, {10, 30, 150, 3}, {10, 30, 400, 3}, {2, 30, 400, 2}, {0, 30, 0, 0}, {10, 50, 50, 10}, {10, 50, 150, 5}, {10, 50, 250, 3},
	} {
		if got := newWordGoal(settings{tc.perDay, tc.perRound}, tc.backlog, 101); got != tc.want {
			t.Errorf("%d a day with %d waiting: got %d, want %d", tc.perDay, tc.backlog, got, tc.want)
		}
	}
}

func TestARecalledWordAlwaysWaitsLongerThanLastTime(t *testing.T) {
	today := time.Date(2026, 3, 10, 0, 0, 0, 0, time.UTC)
	yesterday := today.AddDate(0, 0, -1)
	hard := card{Stability: 0.2, Difficulty: 10, LastReviewedOn: &yesterday, DueOn: today}
	for want := 2; want <= 4; want++ {
		hard = hard.after(Recalled, today)
		if got := daysBetween(today, hard.DueOn); got < want {
			t.Fatalf("got %d days, want at least %d", got, want)
		}
		today = hard.DueOn
	}
}

func TestTheLastWordsAreNotHeldBackByTheBacklog(t *testing.T) {
	usual := settings{10, 40}
	if got := newWordGoal(usual, 160, 100); got != 10 {
		t.Fatalf("got %d with 100 words left", got)
	}
	if got := newWordGoal(usual, 200, 100); got != 3 {
		t.Fatalf("got %d with too many reviews waiting", got)
	}
}

func TestTheFirstDayAfterALongBreakBringsFewNewWords(t *testing.T) {
	for _, tc := range []struct{ goal, daysAway, backlog, want int }{
		{10, 1, 60, 10}, {10, 6, 60, 10}, {10, 7, 60, 3}, {10, 21, 11, 3}, {10, 21, 10, 10}, {2, 21, 60, 2}, {0, 21, 60, 0},
	} {
		if got := easedAfterBreak(tc.goal, tc.daysAway, tc.backlog); got != tc.want {
			t.Errorf("%d words after %d days with %d waiting: got %d, want %d", tc.goal, tc.daysAway, tc.backlog, got, tc.want)
		}
	}
}

func TestAWordIsFirmWhenItsNextReviewIsThreeWeeksAway(t *testing.T) {
	today := time.Date(2026, 3, 2, 0, 0, 0, 0, time.UTC)
	for tenths := range 400 {
		reviewedOn := today.AddDate(0, 0, -5)
		reviewed := card{Stability: 1 + float64(tenths)/10, Difficulty: 5, LastReviewedOn: &reviewedOn, DueOn: today}.after(Recalled, today)
		isFarAway := daysBetween(today, reviewed.DueOn) >= firmIntervalDays
		if isFirm := reviewed.Stability >= firmStability; isFirm != isFarAway {
			t.Fatalf("stability %.2f, next review in %d days: firm = %v", reviewed.Stability, daysBetween(today, reviewed.DueOn), isFirm)
		}
	}
}

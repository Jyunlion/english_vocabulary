package study_test

import (
	"context"
	"slices"
	"testing"
	"time"

	"github.com/Jyunlion/english_vocabulary/backend/internal/study"
)

func TestRecallCountsTheFirstAnswerOfEachReviewDay(t *testing.T) {
	f := newFixture(t, 2)
	ids := []int64{f.queue()[0].Word.ID, f.queue()[1].Word.ID}
	for _, id := range ids {
		f.introduce(id)
		f.review(id, study.Recalled)
	}
	if recall := f.learned().Recall; recall.Reviewed != 0 {
		t.Fatalf("got %+v before any later review", recall)
	}
	f.now = f.now.AddDate(0, 0, 10)
	f.review(ids[0], study.Forgot)
	f.review(ids[0], study.Recalled)
	f.review(ids[1], study.Recalled)
	if recall := f.learned().Recall; recall != (study.Recall{Reviewed: 2, Remembered: 1}) {
		t.Fatalf("got %+v", recall)
	}
	f.now = f.now.AddDate(0, 0, 31)
	learned := f.learned()
	if learned.Recall.Reviewed != 0 || learned.RecallBefore != (study.Recall{Reviewed: 2, Remembered: 1}) {
		t.Fatalf("got %+v and %+v after a month", learned.Recall, learned.RecallBefore)
	}
	if learned.FirmCount != f.summary().FirmCount {
		t.Fatalf("got %d firm words, want %d", learned.FirmCount, f.summary().FirmCount)
	}
}

func TestWordsRecalledAfterAMonthAreCountedByTheirLatestReview(t *testing.T) {
	f := newFixture(t, 3)
	items := f.queue()
	for _, item := range items {
		f.introduce(item.Word.ID)
		f.review(item.Word.ID, study.Recalled)
	}
	f.now = f.now.AddDate(0, 0, 29)
	f.review(items[0].Word.ID, study.Recalled)
	if long := f.learned().LongRecall; long != (study.LongRecall{}) {
		t.Fatalf("got %+v within a month", long)
	}
	f.now = f.now.AddDate(0, 0, 6)
	f.review(items[1].Word.ID, study.Recalled)
	f.review(items[2].Word.ID, study.Forgot)
	f.review(items[2].Word.ID, study.Recalled)
	if long := f.learned().LongRecall; long != (study.LongRecall{Words: 1, Longest: items[1].Word.Headword, LongestDays: 35}) {
		t.Fatalf("got %+v", long)
	}
}

func TestSummaryCountsWhatWasGainedInTheLastWeek(t *testing.T) {
	f := newFixture(t, 3)
	ids := []int64{}
	for _, item := range f.queue() {
		ids = append(ids, item.Word.ID)
	}
	f.introduce(ids[0])
	f.review(ids[0], study.Recalled)
	if got := f.summary(); got.WeekLearned != 1 || got.WeekFirm != 0 {
		t.Fatalf("got %d learned and %d firm", got.WeekLearned, got.WeekFirm)
	}
	for f.summary().FirmCount == 0 {
		f.now = f.now.AddDate(0, 0, 14)
		f.review(ids[0], study.Recalled)
	}
	f.introduce(ids[1])
	if got := f.summary(); got.WeekLearned != 0 || got.WeekFirm != 1 {
		t.Fatalf("got %d learned and %d firm on the day it became firm", got.WeekLearned, got.WeekFirm)
	}
	f.now = f.now.AddDate(0, 0, 7)
	if got := f.summary(); got.WeekFirm != 0 || got.FirmCount != 1 {
		t.Fatalf("got %d firm a week later", got.WeekFirm)
	}
}

func TestSummaryTellsWhatTodayAddedToTheBook(t *testing.T) {
	f := newFixture(t, 4)
	ids := []int64{}
	for _, item := range f.queue() {
		ids = append(ids, item.Word.ID)
	}
	expect := func(when string, learned, firm int) {
		t.Helper()
		if got := f.summary(); got.LearnedToday != learned || got.FirmToday != firm {
			t.Fatalf("got %d learned and %d firm %s", got.LearnedToday, got.FirmToday, when)
		}
	}
	f.introduce(ids[0])
	f.introduce(ids[1])
	expect("before anything was recalled", 0, 0)
	f.review(ids[0], study.Forgot)
	f.review(ids[0], study.Recalled)
	expect("after the first recall", 1, 0)
	f.now = f.now.AddDate(0, 0, 1)
	expect("the next morning", 0, 0)
	f.review(ids[1], study.Recalled)
	expect("after recalling a word seen the day before", 1, 0)
	for f.summary().FirmCount == 0 {
		f.now = f.now.AddDate(0, 0, 14)
		f.review(ids[0], study.Recalled)
	}
	expect("on the day a word became firm", 0, 1)
	f.now = f.now.AddDate(0, 0, 60)
	f.review(ids[0], study.Recalled)
	expect("when a firm word stayed firm", 0, 0)
}

func TestTodaysChangesMatchTheFiguresOfTheBook(t *testing.T) {
	f := newFixture(t, 12)
	names := f.queue()
	for _, item := range names[:3] {
		f.introduce(item.Word.ID)
		f.review(item.Word.ID, study.Recalled)
	}
	for f.summary().FirmCount < 3 {
		f.now = f.now.AddDate(0, 0, 14)
		for _, item := range names[:3] {
			f.review(item.Word.ID, study.Recalled)
		}
	}
	f.now = f.now.AddDate(0, 0, 60)
	morning := f.summary()
	f.review(names[0].Word.ID, study.Forgot)
	f.introduce(names[3].Word.ID)
	f.review(names[3].Word.ID, study.Recalled)
	f.introduce(names[4].Word.ID)
	evening := f.summary()
	if evening.FirmCount >= morning.FirmCount || evening.FirmChange != evening.FirmCount-morning.FirmCount {
		t.Fatalf("firm words went from %d to %d, reported as %d", morning.FirmCount, evening.FirmCount, evening.FirmChange)
	}
	if evening.TaughtToday != 1 || evening.TaughtToday != evening.LearnedCount-morning.LearnedCount {
		t.Fatalf("learned words went from %d to %d, reported as %d", morning.LearnedCount, evening.LearnedCount, evening.TaughtToday)
	}
}

func TestWordsSetAsideForTomorrowCountInTodaysChange(t *testing.T) {
	ctx := context.Background()
	f, first, second := newRepeatFixture(t)
	f.review(second.Word.ID, study.Recalled)
	for f.summary().FirmCount < 2 {
		f.now = f.now.AddDate(0, 0, 14)
		f.review(first.Word.ID, study.Recalled)
	}
	expectChange := func(when string, firmInTheMorning, want int) {
		t.Helper()
		got := f.summary()
		if got.FirmChange != want || got.FirmCount-firmInTheMorning != want || got.TaughtToday != 0 {
			t.Fatalf("%s: firm words went from %d to %d, reported as %d", when, firmInTheMorning, got.FirmCount, got.FirmChange)
		}
	}
	setAside := func() {
		t.Helper()
		if err := f.service.ReviewByTomorrow(ctx, []int64{first.Word.ID}); err != nil {
			t.Fatal(err)
		}
	}
	f.now = f.now.AddDate(0, 0, 1)
	setAside()
	expectChange("without a review that day", 2, -2)
	if _, err := f.service.Restore(ctx, f.backup()); err != nil {
		t.Fatal(err)
	}
	expectChange("after a restore", 2, -2)
	f.now = f.now.AddDate(0, 0, 1)
	expectChange("the next morning", 0, 0)
	f.review(first.Word.ID, study.Recalled)
	setAside()
	expectChange("when it was weak already", 0, 0)
}

func TestWhatTodayAddedMatchesTheBookWhenAWordIsRepeatedOnAnotherPage(t *testing.T) {
	f, first, second := newRepeatFixture(t)
	ids := []int64{second.Word.ID, first.Word.ID, first.Word.ID, first.Word.ID, first.Word.ID}
	for _, id := range ids {
		before := f.summary()
		reviewed := f.review(id, study.Recalled)
		after := f.summary()
		firm := after.FirmCount - before.FirmCount
		learned := after.LearnedCount - before.LearnedCount - firm
		if after.FirmChange != firm || after.TaughtToday != after.LearnedCount-before.LearnedCount {
			t.Fatalf("got a change of %d firm and %d learned words", after.FirmChange, after.TaughtToday)
		}
		if after.FirmToday != firm || after.LearnedToday != max(learned, 0) {
			t.Fatalf("got %d learned and %d firm, the book went from %d and %d to %d and %d", after.LearnedToday, after.FirmToday, before.LearnedCount, before.FirmCount, after.LearnedCount, after.FirmCount)
		}
		for f.now.Format(time.DateOnly) < reviewed.DueOn {
			f.now = f.now.AddDate(0, 0, 1)
		}
	}
	if f.summary().FirmCount != 2 {
		t.Fatalf("got %d firm words", f.summary().FirmCount)
	}
}

func TestUpcomingCountsUnfinishedReviewsForTomorrow(t *testing.T) {
	f := newFixture(t, 2)
	waiting, recalled := f.queue()[0].Word.ID, f.queue()[1].Word.ID
	f.introduce(waiting)
	f.introduce(recalled)
	due := f.review(recalled, study.Recalled).DueOn
	upcoming := f.learned().Upcoming
	if len(upcoming) != 7 || upcoming[0].Date != "2026-03-11" || upcoming[6].Date != "2026-03-17" {
		t.Fatalf("got %+v", upcoming)
	}
	for i, day := range upcoming {
		want := 0
		if i == 0 {
			want++
		}
		if day.Date == due {
			want++
		}
		if day.Count != want {
			t.Errorf("%s: got %d, want %d", day.Date, day.Count, want)
		}
	}
}

func TestHistoryCountsNewAndReviewedWordsByDay(t *testing.T) {
	f := newFixture(t, 3)
	history := func() []study.StudiedDay {
		t.Helper()
		got, err := f.service.History(context.Background())
		if err != nil {
			t.Fatal(err)
		}
		return got.Days
	}
	if got := history(); len(got) != 0 {
		t.Fatalf("got %+v", got)
	}
	items := f.queue()
	for _, item := range items[:2] {
		f.introduce(item.Word.ID)
		f.review(item.Word.ID, study.Recalled)
	}
	f.now = f.now.AddDate(0, 0, 40)
	f.review(items[0].Word.ID, study.Forgot)
	f.review(items[0].Word.ID, study.Recalled)
	want := []study.StudiedDay{{Date: "2026-03-10", Learned: 2}, {Date: "2026-04-19", Reviewed: 1}}
	if got := history(); !slices.Equal(got, want) {
		t.Fatalf("got %+v", got)
	}
}

func TestUpcomingReviewsAreSpreadOverRounds(t *testing.T) {
	f := newFixture(t, 25)
	if err := f.service.SetNewPerDay(context.Background(), 40); err != nil {
		t.Fatal(err)
	}
	if err := f.service.SetReviewsPerRound(context.Background(), 10); err != nil {
		t.Fatal(err)
	}
	for _, item := range f.queue() {
		f.introduce(item.Word.ID)
	}
	want := []int{10, 10, 5, 0, 0, 0, 0}
	for i, day := range f.learned().Upcoming {
		if day.Count != want[i] {
			t.Errorf("%s: got %d, want %d", day.Date, day.Count, want[i])
		}
	}
}

func TestWordsThatUsedToBeForgottenAreNamedOnceRemembered(t *testing.T) {
	f := newFixture(t, 2)
	items := f.queue()
	often, once := items[0].Word, items[1].Word
	f.learn(often.ID)
	f.learn(once.ID)
	for range 2 {
		f.now = f.now.AddDate(0, 0, 10)
		f.review(often.ID, study.Forgot)
		f.review(often.ID, study.Recalled)
	}
	if got := f.summary().Overcame; len(got) != 0 {
		t.Fatalf("got %+v on a day it was forgotten", got)
	}
	f.now = f.now.AddDate(0, 0, 10)
	f.review(often.ID, study.Recalled)
	f.review(once.ID, study.Recalled)
	if got := f.summary().Overcame; !slices.Equal(got, []study.Overcome{{Headword: often.Headword, Times: 2}}) {
		t.Fatalf("got %+v", got)
	}
}

func TestWordsMissedLastTimeAreCountedWhenAskedAgain(t *testing.T) {
	f := newFixture(t, 3)
	items := f.queue()
	missed, stillMissed, remembered := items[0].Word.ID, items[1].Word.ID, items[2].Word.ID
	for _, id := range []int64{missed, stillMissed, remembered} {
		f.learn(id)
	}
	f.now = f.now.AddDate(0, 0, 10)
	for _, id := range []int64{missed, stillMissed} {
		f.review(id, study.Forgot)
		f.review(id, study.Recalled)
	}
	f.review(remembered, study.Recalled)
	if got := f.summary().RecalledAgain; got != (study.RecalledAgain{}) {
		t.Fatalf("got %+v on the day they were missed", got)
	}
	f.now = f.now.AddDate(0, 0, 60)
	f.review(missed, study.Recalled)
	f.review(stillMissed, study.Forgot)
	f.review(stillMissed, study.Recalled)
	f.review(remembered, study.Recalled)
	if got := f.summary().RecalledAgain; got != (study.RecalledAgain{Asked: 2, Recalled: 1}) {
		t.Fatalf("got %+v", got)
	}
}

func TestTheFirstWeekIsCountedOnceItIsOver(t *testing.T) {
	f := newFixture(t, 40)
	var firstWeek []int64
	for day := range 7 {
		for _, item := range f.queue() {
			if item.Mode != "learn" || len(firstWeek) == 2*(day+1) {
				continue
			}
			f.learn(item.Word.ID)
			firstWeek = append(firstWeek, item.Word.ID)
		}
		if got := f.summary().FirstWeek; got != nil {
			t.Fatalf("got %+v on day %d", got, day+1)
		}
		f.now = f.now.AddDate(0, 0, 1)
	}
	f.now = f.now.AddDate(0, 0, 20)
	for i, id := range firstWeek[:12] {
		if i < 3 {
			f.review(id, study.Forgot)
		}
		f.review(id, study.Recalled)
	}
	f.review(firstWeek[12], study.Forgot)
	f.review(firstWeek[12], study.Forgot)
	summary := f.summary()
	want := study.FirstWeek{Learned: 14, Reviewed: 13, Remembered: 9}
	if summary.FirstWeek == nil || *summary.FirstWeek != want {
		t.Fatalf("got %+v", summary.FirstWeek)
	}
	if summary.RecoveredToday != 3 || summary.StillOutToday != 1 {
		t.Fatalf("got %d recalled after a miss, %d still out", summary.RecoveredToday, summary.StillOutToday)
	}
	learned, err := f.service.Learned(context.Background())
	if err != nil {
		t.Fatal(err)
	}
	if learned.FirstWeek == nil || *learned.FirstWeek != want {
		t.Fatalf("got %+v", learned.FirstWeek)
	}
}

func TestTheDayTheBookWasFinishedIsKept(t *testing.T) {
	f := newFixture(t, 2)
	items := f.queue()
	f.learn(items[0].Word.ID)
	if got := f.summary().Finished; got != nil {
		t.Fatalf("got %+v before the last word", got)
	}
	f.now = f.now.AddDate(0, 0, 3)
	finishedOn := f.now.Format(time.DateOnly)
	f.learn(items[1].Word.ID)
	f.now = f.now.AddDate(0, 0, 20)
	f.review(items[0].Word.ID, study.Recalled)
	got := f.summary().Finished
	if got == nil || got.Date != finishedOn || got.ActiveDays != 2 {
		t.Fatalf("got %+v, want 2 days until %s", got, finishedOn)
	}
}

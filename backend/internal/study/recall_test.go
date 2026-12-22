package study_test

import (
	"testing"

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
	if recall := f.learned().Recall; recall.Reviewed != 0 {
		t.Fatalf("got %+v after a month", recall)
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

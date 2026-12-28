package study_test

import (
	"context"
	"slices"
	"testing"

	"github.com/google/uuid"

	"github.com/Jyunlion/english_vocabulary/backend/internal/study"
)

func TestRecordsSentTheNextDayCountOnTheDayTheyWereMade(t *testing.T) {
	f := newFixture(t, 3)
	_, reading := f.addReading()
	word := f.queue()[0].Word.ID
	yesterday := study.OnDay(context.Background(), f.service.Today())
	f.now = f.now.AddDate(0, 0, 1)
	if err := f.service.Introduce(yesterday, word); err != nil {
		t.Fatal(err)
	}
	reviewed, err := f.service.Review(yesterday, word, uuid.New(), study.Recalled)
	if err != nil {
		t.Fatal(err)
	}
	if err := f.service.RecordPractice(yesterday, uuid.New()); err != nil {
		t.Fatal(err)
	}
	if err := f.service.FinishReading(yesterday, reading, nil); err != nil {
		t.Fatal(err)
	}
	if got := f.summary(); got.IntroducedToday != 0 || got.ReviewedToday != 0 || got.Streak != 1 || reviewed.DueOn != "2026-03-14" {
		t.Fatalf("due on %s, got %+v", reviewed.DueOn, got)
	}
	history, err := f.service.History(context.Background())
	if err != nil {
		t.Fatal(err)
	}
	if want := []study.StudiedDay{{Date: "2026-03-10", Learned: 1, Practiced: 1, Read: 1}}; !slices.Equal(history.Days, want) {
		t.Fatalf("got %+v", history.Days)
	}
	if err := f.service.ReopenReading(context.Background(), reading); err != nil {
		t.Fatal(err)
	}
	if history, err = f.service.History(context.Background()); err != nil || history.Days[0].Read != 0 {
		t.Fatalf("got %+v, %v", history.Days, err)
	}
}

func TestALateRecordNeverGoesBeforeALaterReview(t *testing.T) {
	f := newFixture(t, 1)
	word := f.queue()[0].Word.ID
	earlier := study.OnDay(context.Background(), f.service.Today())
	f.now = f.now.AddDate(0, 0, 2)
	f.introduce(word)
	f.review(word, study.Forgot)
	if _, err := f.service.Review(earlier, word, uuid.New(), study.Recalled); err != nil {
		t.Fatal(err)
	}
	if got := f.summary(); got.ReviewedToday != 1 || got.ReviewsInRound != 0 || got.ActiveDayCount != 1 {
		t.Fatalf("got %+v", got)
	}
}

func TestAnUnbelievableDayCountsAsToday(t *testing.T) {
	f := newFixture(t, 2)
	for i, item := range f.queue() {
		day := f.service.Today().AddDate(0, 0, []int{1, -31}[i])
		if err := f.service.Introduce(study.OnDay(context.Background(), day), item.Word.ID); err != nil {
			t.Fatal(err)
		}
	}
	if got := f.summary(); got.IntroducedToday != 2 {
		t.Fatalf("got %+v", got)
	}
}

package study_test

import (
	"context"
	"slices"
	"testing"
	"time"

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

func TestALateReviewIsKeptOnItsDayWithoutChangingALaterOne(t *testing.T) {
	ctx := context.Background()
	for _, latest := range []study.Rating{study.Recalled, study.Forgot} {
		f := newFixture(t, 1)
		word := f.queue()[0].Word.ID
		f.learn(word)
		f.now = f.now.AddDate(0, 0, 10)
		phone := study.OnDay(ctx, f.service.Today())
		beforeDesktop := f.card(word)
		f.now = f.now.AddDate(0, 0, 1)
		desktop := uuid.New()
		if _, err := f.service.Review(ctx, word, desktop, latest); err != nil {
			t.Fatal(err)
		}
		f.now = f.now.Add(time.Minute)
		card, today := f.card(word), f.summary()
		first, second := uuid.New(), uuid.New()
		for range 2 {
			for i, id := range []uuid.UUID{first, second} {
				if _, err := f.service.Review(phone, word, id, []study.Rating{study.Forgot, study.Recalled}[i]); err != nil {
					t.Fatal(err)
				}
			}
		}
		if got := f.card(word); got != card {
			t.Fatalf("got %s, want %s", got, card)
		}
		got := f.summary()
		if got.ActiveDayCount != today.ActiveDayCount+1 || got.ReviewedToday != 1 || got.ReviewsInRound != today.ReviewsInRound || got.FirmChange != today.FirmChange {
			t.Fatalf("got %+v, want %+v", got, today)
		}
		if days := f.studiedDays(); len(days) != 3 || days[1].Date != "2026-03-20" || days[1].Reviewed != 1 || days[2].Reviewed != 1 {
			t.Fatalf("got %+v", days)
		}
		if recall := f.learned().Recall; recall.Reviewed != 2 || recall.Remembered != map[study.Rating]int{study.Recalled: 1}[latest] {
			t.Fatalf("got %+v", recall)
		}
		if err := f.service.UndoReview(ctx, word, desktop); err != nil {
			t.Fatal(err)
		}
		if got := f.card(word); got != beforeDesktop {
			t.Fatalf("got %s, want %s after undoing the latest review", got, beforeDesktop)
		}
		if days := f.queue()[0].DaysForgotten; days != 1 {
			t.Fatalf("forgotten on %d days", days)
		}
		for _, id := range []uuid.UUID{second, first} {
			if err := f.service.UndoReview(ctx, word, id); err != nil {
				t.Fatal(err)
			}
		}
		if got := f.card(word); got != beforeDesktop || len(f.studiedDays()) != 1 {
			t.Fatalf("got %s and %+v", got, f.studiedDays())
		}
	}
}

func TestALateReviewCanBeUndoneAfterALaterOne(t *testing.T) {
	ctx := context.Background()
	f := newFixture(t, 1)
	word := f.queue()[0].Word.ID
	phone := study.OnDay(ctx, f.service.Today())
	f.now = f.now.AddDate(0, 0, 2)
	f.introduce(word)
	f.review(word, study.Forgot)
	card := f.card(word)
	late := uuid.New()
	if _, err := f.service.Review(phone, word, late, study.Recalled); err != nil {
		t.Fatal(err)
	}
	if got := f.summary(); f.card(word) != card || got.ReviewedToday != 1 || got.ReviewsInRound != 1 || got.ActiveDayCount != 2 {
		t.Fatalf("got %+v", got)
	}
	if _, err := f.service.Restore(ctx, f.backup()); err != nil {
		t.Fatal(err)
	}
	if err := f.service.UndoReview(ctx, word, late); err != nil {
		t.Fatal(err)
	}
	if got := f.summary(); f.card(word) != card || got.ActiveDayCount != 1 {
		t.Fatalf("got %+v", got)
	}
}

func TestALateFirstReviewOfARepeatedWordSharesTheMemory(t *testing.T) {
	ctx := context.Background()
	f, first, second := newRepeatFixture(t)
	phone := study.OnDay(ctx, f.service.Today())
	f.now = f.now.AddDate(0, 0, 20)
	f.review(first.Word.ID, study.Recalled)
	card, late := f.card(first.Word.ID), uuid.New()
	if _, err := f.service.Review(phone, second.Word.ID, late, study.Recalled); err != nil {
		t.Fatal(err)
	}
	if got := f.card(first.Word.ID); got != card {
		t.Fatalf("got %s, want %s", got, card)
	}
	if a, b := f.standingAt(first.Word.ID), f.standingAt(second.Word.ID); b.Status != a.Status || *b.DueInDays != *a.DueInDays {
		t.Fatalf("got %+v, want %+v", b, a)
	}
	if err := f.service.UndoReview(ctx, second.Word.ID, late); err != nil {
		t.Fatal(err)
	}
	if got := f.standingAt(second.Word.ID); got.DueInDays != nil {
		t.Fatalf("got %+v", got)
	}
}

func (f *fixture) studiedDays() []study.StudiedDay {
	f.t.Helper()
	history, err := f.service.History(context.Background())
	if err != nil {
		f.t.Fatal(err)
	}
	return history.Days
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

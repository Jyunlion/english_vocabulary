package study_test

import (
	"context"
	"testing"

	"github.com/google/uuid"

	"github.com/Jyunlion/english_vocabulary/backend/internal/book"
	"github.com/Jyunlion/english_vocabulary/backend/internal/book/booktest"
	"github.com/Jyunlion/english_vocabulary/backend/internal/study"
)

func newRepeatFixture(t *testing.T) (f *fixture, first, second study.QueueItem) {
	t.Helper()
	f = newFixture(t, 1)
	file := booktest.File("word000")
	again := booktest.File("Word000").Sections[0]
	again.Affix, again.Words[0].Page = "again-", 40
	file.Sections = append(file.Sections, again)
	if err := book.NewStore(f.pool).Import(context.Background(), file); err != nil {
		t.Fatal(err)
	}
	if err := f.service.SetNewPerDay(context.Background(), 1); err != nil {
		t.Fatal(err)
	}
	first = f.queue()[0]
	f.introduce(first.Word.ID)
	f.review(first.Word.ID, study.Recalled)
	f.now = f.now.AddDate(0, 0, 1)
	return f, first, f.queue()[0]
}

func TestARepeatedWordContinuesFromItsEarlierReviews(t *testing.T) {
	f, first, second := newRepeatFixture(t)
	if second.Mode != "review" || second.LearnedOnPage != 1 || second.Introduction == nil {
		t.Fatalf("got %+v", second)
	}
	if summary := f.summary(); summary.NewInRound != 1 || summary.RepeatsInRound != 1 {
		t.Fatalf("got %+v", summary)
	}
	reviewed := f.review(second.Word.ID, study.Recalled)
	f.now = f.now.AddDate(0, 0, second.Next.Recalled)
	if got := f.now.Format("2006-01-02"); got != reviewed.DueOn {
		t.Fatalf("due on %s, promised %s", reviewed.DueOn, got)
	}
	due := f.queue()
	if len(due) != 1 || due[0].Word.ID != first.Word.ID {
		t.Fatalf("got %d items starting with %+v", len(due), due[0])
	}
	f.review(due[0].Word.ID, study.Recalled)
	if rest := f.queue(); len(rest) != 0 {
		t.Fatalf("the other page is asked as well: %+v", rest)
	}
}

func TestARepeatedWordCountsOnceInTheDay(t *testing.T) {
	f, _, second := newRepeatFixture(t)
	f.review(second.Word.ID, study.Recalled)
	if queue := f.fullQueue(); len(queue.Items) != 0 || queue.LearnedToday != 0 || queue.RecalledToday != 1 {
		t.Fatalf("got %+v", queue)
	}
	if summary := f.summary(); summary.IntroducedToday != 1 || summary.LearnedCount != 2 {
		t.Fatalf("got %+v", summary)
	}
}

func TestUndoingTheFirstReviewOfARepeatedWordPutsBothBack(t *testing.T) {
	f, first, second := newRepeatFixture(t)
	before := f.card(first.Word.ID)
	reviewID := uuid.New()
	if _, err := f.service.Review(context.Background(), second.Word.ID, reviewID, study.Forgot); err != nil {
		t.Fatal(err)
	}
	if f.card(first.Word.ID) == before {
		t.Fatal("the earlier card kept its schedule")
	}
	if err := f.service.UndoReview(context.Background(), second.Word.ID, reviewID); err != nil {
		t.Fatal(err)
	}
	if got := f.card(first.Word.ID); got != before {
		t.Fatalf("got %s, want %s", got, before)
	}
	if again := f.queue(); len(again) != 1 || again[0].LearnedOnPage != 1 {
		t.Fatalf("got %+v", again)
	}
	f.review(second.Word.ID, study.Easy)
}

func TestAWordNeverSeenCannotBeReviewed(t *testing.T) {
	f := newFixture(t, 1)
	if _, err := f.service.Review(context.Background(), f.queue()[0].Word.ID, uuid.New(), study.Recalled); err == nil {
		t.Fatal("reviewed a word that was never shown")
	}
}

package study_test

import (
	"context"
	"testing"
	"time"

	"github.com/google/uuid"

	"github.com/Jyunlion/english_vocabulary/backend/internal/study"
)

func (f *fixture) setAmounts(newPerDay, reviewsPerRound int) {
	f.t.Helper()
	ctx := context.Background()
	if err := f.service.SetNewPerDay(ctx, newPerDay); err != nil {
		f.t.Fatal(err)
	}
	if err := f.service.SetReviewsPerRound(ctx, reviewsPerRound); err != nil {
		f.t.Fatal(err)
	}
}

func (f *fixture) addExtraWords(count int) {
	f.t.Helper()
	if err := f.service.AddExtraWords(context.Background(), count); err != nil {
		f.t.Fatal(err)
	}
}

func (f *fixture) finishRound() (last int64, lastReview uuid.UUID) {
	f.t.Helper()
	for _, item := range f.queue() {
		if item.Mode == "learn" {
			f.introduce(item.Word.ID)
		}
		last, lastReview = item.Word.ID, uuid.New()
		if _, err := f.service.Review(context.Background(), last, lastReview, study.Recalled); err != nil {
			f.t.Fatal(err)
		}
	}
	return last, lastReview
}

func (f *fixture) withWaitingReviews(count int) *fixture {
	f.t.Helper()
	_, err := f.pool.Exec(context.Background(), `
		INSERT INTO cards (word_id, introduced_on, due_on, stability, difficulty, last_reviewed_on)
		SELECT id, '2026-02-01', '2026-02-10', ordinal + 1, 5, '2026-02-01' FROM words WHERE ordinal < $1`, count)
	if err != nil {
		f.t.Fatal(err)
	}
	return f
}

func (f *fixture) expectFinished(when string) {
	f.t.Helper()
	if got := f.summary(); !got.RoundFinished && got.ReviewsInRound > 0 || got.ExtraRound || got.NewInRound != 0 || got.ToRecall != 0 {
		f.t.Fatalf("today is no longer finished %s: %+v", when, got)
	}
}

func TestAFinishedDayStaysFinishedWhenTheAmountsChange(t *testing.T) {
	for name, amounts := range map[string][2]int{
		"more new words":     {15, 40},
		"fewer new words":    {5, 40},
		"no new words":       {0, 40},
		"more reviews":       {10, 50},
		"fewer reviews":      {10, 30},
		"more of everything": {30, 100},
	} {
		t.Run(name, func(t *testing.T) {
			f := newFixture(t, 250).withWaitingReviews(100)
			f.setAmounts(10, 40)
			f.finishRound()
			f.expectFinished("before the change")
			f.setAmounts(amounts[0], amounts[1])
			f.expectFinished("after the change")
			if got := f.summary(); got.NewPerDay != amounts[0] || got.ReviewsPerRound != amounts[1] || !got.ChangesTomorrow {
				t.Fatalf("got %+v", got)
			}
			f.setAmounts(10, 40)
			f.expectFinished("after changing back")
			if f.summary().ChangesTomorrow {
				t.Fatal("the amounts are back to what they were, so nothing changes tomorrow")
			}
			f.setAmounts(amounts[0], amounts[1])
			f.now = f.now.AddDate(0, 0, 1)
			if got := f.summary(); got.NewInRound != got.NewGoal || got.ReviewsInRound != min(got.ReviewsDue, amounts[1]) || got.RoundFinished || got.ChangesTomorrow {
				t.Fatalf("the next day got %+v", got)
			}
		})
	}
}

func TestAnotherRoundAfterAFinishedDayChangesIsAWholeRound(t *testing.T) {
	for _, reviewsPerRound := range []int{30, 50} {
		f := newFixture(t, 250).withWaitingReviews(200)
		f.setAmounts(10, 40)
		f.finishRound()
		f.setAmounts(10, reviewsPerRound)
		if got := f.summary(); !got.RoundFinished || got.ReviewsInRound != 40 || got.ReviewsPerRound != reviewsPerRound {
			t.Fatalf("with %d from tomorrow, another round today got %+v", reviewsPerRound, got)
		}
		for _, item := range f.queue()[:15] {
			f.review(item.Word.ID, study.Recalled)
		}
		f.setAmounts(12, reviewsPerRound)
		if got := f.summary(); got.RoundFinished || !got.ExtraRound || got.ReviewsInRound != 25 || got.NewInRound != 0 {
			t.Fatalf("with %d from tomorrow, halfway through another round got %+v", reviewsPerRound, got)
		}
		f.finishRound()
		f.expectFinished("after another round")
		if got := f.summary(); !got.RoundFinished || got.ReviewsInRound != 40 {
			t.Fatalf("after two rounds got %+v", got)
		}
	}
}

func TestAVersionThatAppliesAmountsAtOnceAsksOnlyForTheDifference(t *testing.T) {
	for newPerDay, wanted := range map[int]int{5: 0, 15: 5} {
		f := newFixture(t, 60)
		f.finishRound()
		f.setAmounts(newPerDay, 40)
		_, err := f.pool.Exec(context.Background(), `UPDATE study_settings SET kept_amounts_on = NULL`)
		if err != nil {
			t.Fatal(err)
		}
		if got := f.summary().NewInRound; got != wanted {
			t.Fatalf("with %d a day got %d more new words, want %d", newPerDay, got, wanted)
		}
	}
}

func TestTomorrowIsDescribedWithTheNewAmounts(t *testing.T) {
	f := newFixture(t, 60)
	f.finishRound()
	f.setAmounts(15, 40)
	if got := f.summary(); got.NewGoal != 15 || !got.ChangesTomorrow {
		t.Fatalf("got %+v", got)
	}
}

func TestUndoingAfterAChangeStillLeavesFurtherChangesForTomorrow(t *testing.T) {
	f := newFixture(t, 60)
	word, review := f.finishRound()
	f.setAmounts(15, 40)
	if err := f.service.UndoReview(context.Background(), word, review); err != nil {
		t.Fatal(err)
	}
	f.setAmounts(20, 50)
	if got := f.summary(); got.NewInRound != 0 || got.ToRecall != 1 || !got.ChangesTomorrow {
		t.Fatalf("got %+v", got)
	}
}

func TestADayOfOnlyNewWordsStaysFinishedWhenTheAmountsChange(t *testing.T) {
	f := newFixture(t, 60)
	f.finishRound()
	f.setAmounts(15, 40)
	f.expectFinished("after the change")
}

func TestAmountsChangeAtOnceBeforeTheDayIsFinished(t *testing.T) {
	f := newFixture(t, 60)
	f.setAmounts(12, 30)
	if got := f.summary(); got.NewInRound != 12 || got.ChangesTomorrow {
		t.Fatalf("before studying got %+v", got)
	}
	word := f.queue()[0].Word.ID
	f.introduce(word)
	f.setAmounts(15, 30)
	if got := f.summary(); got.NewInRound != 14 || got.ToRecall != 1 || got.ChangesTomorrow {
		t.Fatalf("halfway got %+v", got)
	}
	f.setAmounts(5, 30)
	if got := f.summary(); got.NewInRound != 4 || got.ToRecall != 1 || got.ChangesTomorrow {
		t.Fatalf("halfway after lowering got %+v", got)
	}
}

func TestExtraWordsCanBeAddedAfterTheAmountsOfAFinishedDayChange(t *testing.T) {
	for _, newPerDay := range []int{5, 15} {
		f := newFixture(t, 60)
		f.finishRound()
		f.setAmounts(newPerDay, 40)
		f.addExtraWords(5)
		if got := f.summary(); got.NewInRound != 5 || !got.ExtraRound {
			t.Fatalf("with %d a day got %+v", newPerDay, got)
		}
		f.introduce(f.queue()[0].Word.ID)
		f.setAmounts(20, 50)
		if got := f.summary(); got.NewInRound != 4 || got.ToRecall != 1 || !got.ExtraRound {
			t.Fatalf("halfway through the extra words got %+v", got)
		}
		if err := f.service.DropExtraWords(context.Background()); err != nil {
			t.Fatal(err)
		}
		f.finishRound()
		f.expectFinished("after dropping the rest of the extra words")
	}
}

func TestUndoingTheLastReviewOfAFinishedDayAddsNothingAfterAChange(t *testing.T) {
	f := newFixture(t, 60)
	word, review := f.finishRound()
	f.setAmounts(15, 40)
	if err := f.service.UndoReview(context.Background(), word, review); err != nil {
		t.Fatal(err)
	}
	if got := f.summary(); got.NewInRound != 0 || got.ToRecall != 1 {
		t.Fatalf("got %+v", got)
	}
	f.review(word, study.Recalled)
	f.expectFinished("after answering again")
}

func TestWordsCarriedOverKeepAFinishedDayFinished(t *testing.T) {
	f := newFixture(t, 60)
	for _, item := range f.queue()[:4] {
		f.introduce(item.Word.ID)
	}
	f.now = f.now.AddDate(0, 0, 1)
	f.finishRound()
	f.setAmounts(15, 40)
	f.expectFinished("after the change")
}

func TestTomorrowQueueUsesTheNewAmounts(t *testing.T) {
	f := newFixture(t, 60)
	f.finishRound()
	f.setAmounts(15, 40)
	tomorrow, err := f.service.TomorrowQueue(context.Background())
	if err != nil {
		t.Fatal(err)
	}
	learned := 0
	for _, item := range tomorrow.Items {
		if item.Mode == "learn" {
			learned++
		}
	}
	if learned != 15 {
		t.Fatalf("got %d new words tomorrow", learned)
	}
}

func TestARestoredBackupStartsWithItsOwnAmounts(t *testing.T) {
	f := newFixture(t, 60)
	f.setAmounts(12, 40)
	backup, err := f.service.Backup(context.Background())
	if err != nil {
		t.Fatal(err)
	}
	f.setAmounts(10, 40)
	f.finishRound()
	f.setAmounts(15, 40)
	if _, err := f.service.Restore(context.Background(), backup); err != nil {
		t.Fatal(err)
	}
	if got := f.summary(); got.NewInRound != 12 || got.ChangesTomorrow {
		t.Fatalf("got %+v on %s", got, f.now.Format(time.DateOnly))
	}
}

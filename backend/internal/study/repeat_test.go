package study_test

import (
	"context"
	"fmt"
	"strings"
	"testing"
	"time"

	"github.com/google/uuid"

	"github.com/Jyunlion/english_vocabulary/backend/internal/book"
	"github.com/Jyunlion/english_vocabulary/backend/internal/book/booktest"
	"github.com/Jyunlion/english_vocabulary/backend/internal/study"
)

func (f *fixture) repeatFirstWord(headwords ...string) {
	f.t.Helper()
	file := booktest.File(headwords...)
	again := booktest.File("Word000").Sections[0]
	again.Affix, again.Words[0].Page = "again-", 40
	file.Sections = append(file.Sections, again)
	if err := book.NewStore(f.pool).Import(context.Background(), file); err != nil {
		f.t.Fatal(err)
	}
}

func newRepeatFixture(t *testing.T) (f *fixture, first, second study.QueueItem) {
	t.Helper()
	f = newFixture(t, 1)
	f.repeatFirstWord("word000")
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
	if summary := f.summary(); summary.NewInRound != 1 || summary.RepeatsInRound != 1 || summary.RepeatsLeft != 1 {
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
	if queue := f.fullQueue(); len(queue.Items) != 0 || queue.LearnedToday != 0 || queue.RepeatedToday != 1 || queue.RecalledToday != 1 {
		t.Fatalf("got %+v", queue)
	}
	if summary := f.summary(); summary.IntroducedToday != 1 || summary.LearnedCount != 2 {
		t.Fatalf("got %+v", summary)
	}
}

func TestAForgottenRepeatedWordDoesNotTakeThePlaceOfAReview(t *testing.T) {
	ctx := context.Background()
	f := newFixture(t, 1)
	names := make([]string, 12)
	for i := range names {
		names[i] = fmt.Sprintf("word%03d", i)
	}
	f.repeatFirstWord(names...)
	_, err := f.pool.Exec(ctx, `
		INSERT INTO cards (word_id, introduced_on, due_on, stability, difficulty, last_reviewed_on)
		SELECT id, '2026-02-01', CASE WHEN headword = 'word000' THEN date '2026-05-01' ELSE '2026-02-10' END, 3, 5, '2026-02-01' FROM words WHERE headword <> 'Word000'`)
	if err != nil {
		t.Fatal(err)
	}
	if err := f.service.SetReviewsPerRound(ctx, 10); err != nil {
		t.Fatal(err)
	}
	var missed []int64
	for _, item := range f.queue() {
		if item.LearnedOnPage > 0 || len(missed) == 0 {
			f.review(item.Word.ID, study.Forgot)
			missed = append(missed, item.Word.ID)
		} else {
			f.review(item.Word.ID, study.Recalled)
		}
	}
	left := f.queue()
	if len(missed) != 2 || len(left) != 2 || left[0].Word.ID != missed[0] || left[1].Word.Headword != "word000" {
		t.Fatalf("missed %v, left %+v", missed, left)
	}
	f.review(left[0].Word.ID, study.Recalled)
	if got := f.summary(); got.RoundFinished || got.ReviewsInRound != 1 {
		t.Fatalf("one word is still waiting: %+v", got)
	}
	f.review(left[1].Word.ID, study.Recalled)
	if got := f.summary(); !got.RoundFinished {
		t.Fatalf("the round is not finished: %+v", got)
	}
	if queue := f.fullQueue(); queue.RecalledToday != 11 || queue.RepeatedToday != 1 {
		t.Fatalf("recalled %d, repeated %d", queue.RecalledToday, queue.RepeatedToday)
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

func TestAWordLearnedOnAnotherPageSaysSoWhereverItIsFound(t *testing.T) {
	f, first, second := newRepeatFixture(t)
	results, err := f.service.Search(context.Background(), "測試")
	if err != nil {
		t.Fatal(err)
	}
	section, err := f.service.Section(context.Background(), second.Word.SectionID)
	if err != nil {
		t.Fatal(err)
	}
	places := append(section.Words, f.standingAt(second.Word.ID))
	for _, result := range results.Words {
		if result.Part != 1 || result.LearnedElsewhere != (result.ID == second.Word.ID) {
			t.Fatalf("got %+v", result)
		}
	}
	for _, word := range places {
		if !word.LearnedElsewhere || word.Status != "new" {
			t.Fatalf("got %+v", word)
		}
	}
	if f.standingAt(first.Word.ID).LearnedElsewhere {
		t.Fatal("the page it was learned on is not elsewhere")
	}
	copied, err := f.service.OfflineCopy(context.Background())
	if err != nil {
		t.Fatal(err)
	}
	for _, word := range copied.ProgressOnly().Progress.Words {
		if word.LearnedElsewhere != (word.ID == second.Word.ID) {
			t.Fatalf("got %+v", word)
		}
	}
	f.introduce(second.Word.ID)
	if again, err := f.service.OfflineCopy(context.Background()); err != nil || again.Content != copied.Content {
		t.Fatalf("got %v", err)
	}
	if f.standingAt(second.Word.ID).LearnedElsewhere {
		t.Fatal("a word being learned here has its own standing")
	}
}

func (f *fixture) standingAt(id int64) study.WordProgress {
	f.t.Helper()
	for _, word := range f.offlineWords() {
		if word.ID == id {
			return word.WordProgress
		}
	}
	f.t.Fatalf("word %d is missing", id)
	return study.WordProgress{}
}

func TestForgettingARepeatedWordCountsOnEveryPage(t *testing.T) {
	f, first, second := newRepeatFixture(t)
	f.review(second.Word.ID, study.Recalled)
	nextAsked := func() study.QueueItem {
		t.Helper()
		for range 60 {
			if items := f.queue(); len(items) > 0 {
				return items[0]
			}
			f.now = f.now.AddDate(0, 0, 1)
		}
		t.Fatal("nothing is due")
		return study.QueueItem{}
	}
	pages := map[int64]bool{}
	for _, wantDays := range []int{0, 1} {
		for miss := range 3 {
			item := nextAsked()
			if item.MissedToday != miss || (miss == 0 && item.DaysForgotten != wantDays) {
				t.Fatalf("miss %d after %d days: got %d misses, %d days", miss, wantDays, item.MissedToday, item.DaysForgotten)
			}
			pages[item.Word.ID] = true
			f.now = f.now.Add(time.Minute)
			f.review(item.Word.ID, study.Forgot)
		}
		if left := f.queue(); len(left) != 0 {
			t.Fatalf("still asked after three misses: %+v", left)
		}
	}
	if !pages[first.Word.ID] || !pages[second.Word.ID] {
		t.Fatalf("only one page was asked: %v", pages)
	}
	if often := f.learned().OftenForgotten; len(often) != 1 || often[0].Times != 2 || !strings.EqualFold(often[0].Headword, "word000") {
		t.Fatalf("got %+v", often)
	}
}

func TestAKnownWordForgottenOnAnotherPageIsNoLongerKnown(t *testing.T) {
	f := newFixture(t, 1)
	f.repeatFirstWord("word000")
	if err := f.service.SetNewPerDay(context.Background(), 1); err != nil {
		t.Fatal(err)
	}
	known := f.queue()[0].Word.ID
	f.markKnown(known)
	if got := f.standingAt(known); !got.Known {
		t.Fatalf("got %+v", got)
	}
	f.review(f.queue()[0].Word.ID, study.Forgot)
	if got := f.standingAt(known); got.Known {
		t.Fatalf("got %+v", got)
	}
}

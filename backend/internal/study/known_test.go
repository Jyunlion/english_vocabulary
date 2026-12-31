package study_test

import (
	"context"
	"errors"
	"slices"
	"testing"

	"github.com/google/uuid"

	"github.com/Jyunlion/english_vocabulary/backend/internal/study"
)

func (f *fixture) markKnown(id int64) uuid.UUID {
	f.t.Helper()
	reviewID := uuid.New()
	f.markKnownAs(id, reviewID)
	return reviewID
}

func (f *fixture) markKnownAs(id int64, reviewID uuid.UUID) {
	f.t.Helper()
	if err := f.service.MarkKnown(context.Background(), id, reviewID); err != nil {
		f.t.Fatal(err)
	}
}

func (f *fixture) standing(headword string) study.WordProgress {
	f.t.Helper()
	results, err := f.service.Search(context.Background(), headword)
	if err != nil || len(results.Words) != 1 {
		f.t.Fatalf("got %+v, %v", results, err)
	}
	return results.Words[0].WordProgress
}

func TestKnownWordsLeaveRoomForWordsToLearn(t *testing.T) {
	f := newFixture(t, 40)
	opening := f.fullQueue()
	if len(opening.Items) != 10 || len(opening.Spare) != 10 || opening.Spare[0].Word.Headword != "word010" || opening.Spare[0].Mode != "learn" {
		t.Fatalf("got %d words and %d spare", len(opening.Items), len(opening.Spare))
	}
	for _, item := range opening.Items[:4] {
		f.markKnown(item.Word.ID)
	}
	for _, item := range opening.Items[4:] {
		f.introduce(item.Word.ID)
		f.review(item.Word.ID, study.Recalled)
	}
	left := f.fullQueue()
	if len(left.Items) != 4 || left.Items[0].Word.Headword != "word010" || left.LearnedToday != 6 || left.RecalledToday != 6 || left.KnownToday != 4 {
		t.Fatalf("got %d words left after %d learned, %d recalled and %d known", len(left.Items), left.LearnedToday, left.RecalledToday, left.KnownToday)
	}
	for _, item := range left.Items {
		f.introduce(item.Word.ID)
		f.review(item.Word.ID, study.Recalled)
	}
	if err := f.service.AddExtraWords(context.Background(), 5); err != nil {
		t.Fatal(err)
	}
	if summary := f.summary(); summary.NewInRound != 5 || summary.KnownToday != 4 {
		t.Fatalf("got %d extra words with %d known", summary.NewInRound, summary.KnownToday)
	}
	history, err := f.service.History(context.Background())
	if err != nil || history.Days[0].Learned != 10 || history.Days[0].Known != 4 {
		t.Fatalf("got %+v, %v", history, err)
	}
}

func TestAKnownWordCanBeTakenBackOrQuestioned(t *testing.T) {
	ctx := context.Background()
	f := newFixture(t, 3)
	words := f.queue()
	undone, doubted := words[0].Word, words[1].Word
	reviewID := f.markKnown(undone.ID)
	if err := f.service.UndoReview(ctx, undone.ID, reviewID); err != nil {
		t.Fatal(err)
	}
	if got := f.standing(undone.Headword); got.Known || got.Status != "new" || got.DueInDays != nil {
		t.Fatalf("got %+v", got)
	}
	f.markKnown(doubted.ID)
	if got := f.standing(doubted.Headword); !got.Known || got.Status != "learning" || *got.DueInDays < 10 {
		t.Fatalf("got %+v", got)
	}
	if err := f.service.MarkKnown(ctx, doubted.ID, uuid.New()); !errors.Is(err, study.ErrNotDue) {
		t.Fatalf("got %v", err)
	}
	for range 2 {
		if err := f.service.ReviewByTomorrow(ctx, []int64{doubted.ID}); err != nil {
			t.Fatal(err)
		}
	}
	if got := f.standing(doubted.Headword); !got.Known || *got.DueInDays != 1 {
		t.Fatalf("got %+v", got)
	}
	if history, err := f.service.History(ctx); err != nil || history.Days[0].Learned != 0 || history.Days[0].Known != 1 {
		t.Fatalf("got %+v, %v after doubting a known word", history, err)
	}
	f.now = f.now.AddDate(0, 0, 1)
	for _, item := range f.queue() {
		if item.Word.ID == doubted.ID && (!item.ConfirmsKnown || item.Next.Recalled < 2 || item.Next.Recalled > 10) {
			t.Fatalf("got %+v", item)
		}
	}
	f.review(doubted.ID, study.Forgot)
	if got := f.standing(doubted.Headword); got.Known {
		t.Fatalf("got %+v after it was forgotten", got)
	}
}

func TestABackupRemembersKnownWords(t *testing.T) {
	ctx := context.Background()
	f := newFixture(t, 2)
	word := f.queue()[0].Word
	f.markKnown(word.ID)
	backup, err := f.service.Backup(ctx)
	if err != nil {
		t.Fatal(err)
	}
	if err := f.service.ReviewByTomorrow(ctx, []int64{word.ID}); err != nil {
		t.Fatal(err)
	}
	if _, err := f.service.Restore(ctx, backup); err != nil {
		t.Fatal(err)
	}
	if got := f.standing(word.Headword); !got.Known {
		t.Fatalf("got %+v", got)
	}
}

func TestAWordFarAheadCanBeLearnedToday(t *testing.T) {
	f := newFixture(t, 40)
	chosen := f.standing("word030")
	if chosen.DueInDays != nil {
		t.Fatalf("got %+v before it is introduced", chosen)
	}
	f.introduce(chosen.ID)
	if got := f.standing("word030"); got.Status != "new" || got.DueInDays == nil || *got.DueInDays != 0 {
		t.Fatalf("got %+v", got)
	}
	if summary := f.summary(); summary.NewInRound != 9 || summary.ToRecall != 1 {
		t.Fatalf("got %d new words and %d to recall, want the chosen word to take one place", summary.NewInRound, summary.ToRecall)
	}
	if !slices.ContainsFunc(f.queue(), func(item study.QueueItem) bool { return item.Word.ID == chosen.ID && item.Mode == "review" }) {
		t.Fatal("the chosen word is not asked today")
	}
}

func TestManyKnownWordsAreConfirmedALittleAtATime(t *testing.T) {
	f := newFixture(t, 40)
	unlearned := func() []study.UnlearnedWord {
		words, err := f.service.UnlearnedWords(context.Background())
		if err != nil {
			t.Fatal(err)
		}
		return words
	}
	words := unlearned()
	if len(words) != 40 || words[0].Headword != "word000" || len(words[0].Senses) == 0 {
		t.Fatalf("got %d words starting with %+v", len(words), words[0])
	}
	perDay := map[int]int{}
	for _, word := range words[:25] {
		f.markKnown(word.ID)
		perDay[*f.standing(word.Headword).DueInDays]++
	}
	first := *f.standing("word000").DueInDays
	if first < 10 || perDay[first] != 10 || perDay[first+1] != 10 || perDay[first+2] != 5 {
		t.Fatalf("got %v", perDay)
	}
	if left := unlearned(); len(left) != 15 || left[0].Headword != "word025" {
		t.Fatalf("got %d words left", len(left))
	}
	if summary := f.summary(); summary.KnownCount != 25 || summary.LearnedCount != 25 || !summary.ExpectsKnown || summary.NewInRound != 10 {
		t.Fatalf("got %d known of %d, and %d new", summary.KnownCount, summary.LearnedCount, summary.NewInRound)
	}
}

func TestKnownWordsStayOutOfTheWordsLearnedLately(t *testing.T) {
	f := newFixture(t, 6)
	words := f.queue()
	f.markKnown(words[0].Word.ID)
	f.introduce(words[1].Word.ID)
	learned, err := f.service.Learned(context.Background())
	if err != nil || len(learned.Days) != 1 || len(learned.Days[0].Words) != 1 || learned.Days[0].Words[0].ID != words[1].Word.ID {
		t.Fatalf("got %+v, %v", learned.Days, err)
	}
}

func TestAForgottenWordIsNoLongerKnown(t *testing.T) {
	f := newFixture(t, 3)
	word := f.queue()[0].Word
	f.markKnown(word.ID)
	f.now = f.now.AddDate(0, 0, *f.standing(word.Headword).DueInDays)
	confirms := func() bool {
		return slices.ContainsFunc(f.queue(), func(item study.QueueItem) bool { return item.Word.ID == word.ID && item.ConfirmsKnown })
	}
	if !confirms() {
		t.Fatal("the first check of a known word is not told apart")
	}
	reviewID := uuid.New()
	if _, err := f.service.Review(context.Background(), word.ID, reviewID, study.Forgot); err != nil {
		t.Fatal(err)
	}
	if got := f.standing(word.Headword); got.Known || f.summary().KnownCount != 0 || confirms() {
		t.Fatalf("got %+v", got)
	}
	if err := f.service.UndoReview(context.Background(), word.ID, reviewID); err != nil {
		t.Fatal(err)
	}
	if got := f.standing(word.Headword); !got.Known {
		t.Fatalf("got %+v after undoing", got)
	}
}

func TestCommonWordsAreOfferedFirstWhenPickingKnownOnes(t *testing.T) {
	ctx := context.Background()
	f := newFixture(t, 4)
	if _, err := f.pool.Exec(ctx, `INSERT INTO word_frequencies (headword, level) VALUES ('word000', 'rare'), ('word002', 'common')`); err != nil {
		t.Fatal(err)
	}
	words, err := f.service.UnlearnedWords(ctx)
	if err != nil {
		t.Fatal(err)
	}
	var order []string
	for _, word := range words {
		order = append(order, word.Headword)
	}
	if !slices.Equal(order, []string{"word002", "word001", "word003", "word000"}) || words[0].Frequency != "common" {
		t.Fatalf("got %v", order)
	}
}

func TestAWordDueTomorrowIsFirstOnlyWhenItWasForgotten(t *testing.T) {
	f := newFixture(t, 1)
	word := f.queue()[0].Word
	f.markKnown(word.ID)
	f.now = f.now.AddDate(0, 0, *f.standing(word.Headword).DueInDays-1)
	if got := f.standing(word.Headword); *got.DueInDays != 1 || got.FirstTomorrow {
		t.Fatalf("a long interval that ends tomorrow: got %+v", got)
	}
	if err := f.service.ReviewByTomorrow(context.Background(), []int64{word.ID}); err != nil {
		t.Fatal(err)
	}
	if got := f.standing(word.Headword); *got.DueInDays != 1 || !got.FirstTomorrow {
		t.Fatalf("asked for tomorrow: got %+v", got)
	}
}

func TestAWordSeenEarlierAndThenKnownLeavesRoomForANewOne(t *testing.T) {
	ctx := context.Background()
	f := newFixture(t, 40)
	seen := f.queue()[0].Word
	f.introduce(seen.ID)
	f.now = f.now.AddDate(0, 0, 1)
	before := f.summary()
	reviewID := f.markKnown(seen.ID)
	got := f.summary()
	if got.NewInRound != before.NewInRound+1 || got.ToRecall != 0 || got.KnownToday != 1 || got.CarriedOverToday != 0 || got.IntroducedToday != 1 {
		t.Fatalf("got %d new, %d to recall, %d known, %d carried over, %d introduced", got.NewInRound, got.ToRecall, got.KnownToday, got.CarriedOverToday, got.IntroducedToday)
	}
	if queue := f.fullQueue(); queue.KnownToday != 1 || queue.LearnedToday != 0 || queue.RecalledToday != 0 || queue.MetBeforeToday != 0 {
		t.Fatalf("got %+v", queue)
	}
	if err := f.service.UndoReview(ctx, seen.ID, reviewID); err != nil {
		t.Fatal(err)
	}
	after := f.summary()
	if after.NewInRound != before.NewInRound || after.ToRecall != 1 || after.KnownToday != 0 || after.CarriedOverToday != 1 {
		t.Fatalf("got %+v after undoing", after)
	}
	f.review(seen.ID, study.Recalled)
	if got := f.standing(seen.Headword); got.Known {
		t.Fatalf("got %+v", got)
	}
}

package study_test

import (
	"context"
	"errors"
	"slices"
	"testing"

	"github.com/Jyunlion/english_vocabulary/backend/internal/study"
)

func (f *fixture) queuedHeadwords() []string {
	f.t.Helper()
	headwords := []string{}
	for _, item := range f.queue() {
		headwords = append(headwords, item.Word.Headword)
	}
	return headwords
}

func TestAPostponedWordIsLearnedLast(t *testing.T) {
	ctx := context.Background()
	f := newFixture(t, 4)
	if err := f.service.SetNewPerDay(ctx, 3); err != nil {
		t.Fatal(err)
	}
	first := f.queue()[0].Word.ID
	if err := f.service.Postpone(ctx, first); err != nil {
		t.Fatal(err)
	}
	if got := f.queuedHeadwords(); !slices.Equal(got, []string{"word001", "word002", "word003"}) {
		t.Fatalf("got %v", got)
	}
	if got := f.standing("word000"); !got.Postponed || got.Status != "new" {
		t.Errorf("got %+v", got)
	}
	if got, err := f.service.PostponedWords(ctx); err != nil || len(got) != 1 || got[0].ID != first {
		t.Errorf("got %+v, %v", got, err)
	}
	for _, item := range f.queue() {
		f.introduce(item.Word.ID)
		f.review(item.Word.ID, study.Recalled)
	}
	f.now = f.now.AddDate(0, 0, 1)
	if got := f.queuedHeadwords(); !slices.Contains(got, "word000") {
		t.Errorf("the postponed word never came: %v", got)
	}
	if got := f.summary(); got.NotIntroduced != 1 || got.LearnedThroughPage == 0 {
		t.Errorf("got %d words left and page %d", got.NotIntroduced, got.LearnedThroughPage)
	}
	if err := f.service.StopPostponing(ctx, first); err != nil {
		t.Fatal(err)
	}
	if f.standing("word000").Postponed {
		t.Error("the word is still postponed")
	}
	if err := f.service.Postpone(ctx, 999_999); !errors.Is(err, study.ErrNotFound) {
		t.Errorf("got %v for a word that does not exist", err)
	}
}

func TestABackupRemembersPostponedWords(t *testing.T) {
	ctx := context.Background()
	source, target := newFixture(t, 2), newFixture(t, 2)
	if err := source.service.Postpone(ctx, source.queue()[0].Word.ID); err != nil {
		t.Fatal(err)
	}
	backup := source.backup()
	if _, err := target.service.Restore(ctx, backup); err != nil {
		t.Fatal(err)
	}
	if !target.standing("word000").Postponed {
		t.Fatal("the word is not postponed after restoring")
	}
	backup.PostponedWords = nil
	if _, err := target.service.Restore(ctx, backup); err != nil {
		t.Fatal(err)
	}
	if !target.standing("word000").Postponed {
		t.Error("an older backup changed the postponed words")
	}
}

package study_test

import (
	"context"
	"reflect"
	"testing"

	"github.com/Jyunlion/english_vocabulary/backend/internal/study"
)

func (f *fixture) savedWords() []study.ListedWord {
	f.t.Helper()
	words, err := f.service.SavedWords(context.Background())
	if err != nil {
		f.t.Fatal(err)
	}
	return words
}

func (f *fixture) saveWord(term string) {
	f.t.Helper()
	word := study.SavedWord{Term: term, Meaning: "測試", Sentence: "A " + term + " here.", Focus: term}
	if err := f.service.SaveWord(context.Background(), word); err != nil {
		f.t.Fatal(err)
	}
}

func TestSavedWordIsAskedAgainAMonthAfterItIsRemembered(t *testing.T) {
	f := newFixture(t, 1)
	ctx := context.Background()
	f.saveWord("slump")
	expect := func(want bool, when string) {
		t.Helper()
		if got := f.savedWords(); len(got) != 1 || got[0].IsWaiting != want {
			t.Fatalf("got %+v %s", got, when)
		}
	}
	expect(true, "when saved")
	for range 2 {
		if err := f.service.RememberSavedWord(ctx, "slump"); err != nil {
			t.Fatal(err)
		}
	}
	expect(false, "when remembered")
	f.now = f.now.AddDate(0, 0, 30)
	expect(true, "a month later")
	if err := f.service.RememberSavedWord(ctx, "slump"); err != nil {
		t.Fatal(err)
	}
	f.now = f.now.AddDate(0, 0, 60)
	expect(false, "two months after the second time")
	f.saveWord("slump")
	expect(false, "after it is saved again")
	if err := f.service.ForgetSavedWord(ctx, "slump"); err != nil {
		t.Fatal(err)
	}
	expect(true, "when forgotten")
}

func TestSavedWordNeedsAMeaning(t *testing.T) {
	f := newFixture(t, 1)
	if err := f.service.SaveWord(context.Background(), study.SavedWord{Term: "slump"}); err == nil {
		t.Fatal("a word without a meaning was saved")
	}
}

func TestBackupKeepsSavedWords(t *testing.T) {
	source, target := newFixture(t, 1), newFixture(t, 1)
	source.saveWord("slump")
	source.saveWord("tariff")
	if err := source.service.RememberSavedWord(context.Background(), "tariff"); err != nil {
		t.Fatal(err)
	}
	backup := source.backup()
	if _, err := target.service.Restore(context.Background(), backup); err != nil {
		t.Fatal(err)
	}
	if got := target.backup().SavedWords; len(got) != 2 || !reflect.DeepEqual(got, backup.SavedWords) {
		t.Fatalf("got %+v", got)
	}
}

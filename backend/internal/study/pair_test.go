package study_test

import (
	"context"
	"errors"
	"reflect"
	"testing"

	"github.com/Jyunlion/english_vocabulary/backend/internal/study"
)

func (f *fixture) pair(id, other int64) {
	f.t.Helper()
	if err := f.service.PairWords(context.Background(), id, other); err != nil {
		f.t.Fatal(err)
	}
}

func (f *fixture) pairedWith(id int64) []string {
	f.t.Helper()
	related, err := f.service.RelatedWords(context.Background(), id)
	if err != nil {
		f.t.Fatal(err)
	}
	headwords := []string{}
	for _, word := range related.Paired {
		headwords = append(headwords, word.Headword)
	}
	return headwords
}

func TestPairedWordsAreShownOnBothCardsUntilTheyAreTakenApart(t *testing.T) {
	ctx := context.Background()
	f := newFixture(t, 3)
	items := f.queue()
	first, second := items[0].Word.ID, items[1].Word.ID
	f.pair(second, first)
	f.pair(first, second)
	if a, b := f.pairedWith(first), f.pairedWith(second); !reflect.DeepEqual(a, []string{"word001"}) || !reflect.DeepEqual(b, []string{"word000"}) {
		t.Fatalf("got %v and %v", a, b)
	}
	if err := f.service.UnpairWords(ctx, first, second); err != nil {
		t.Fatal(err)
	}
	if got := f.pairedWith(first); len(got) != 0 {
		t.Fatalf("got %v", got)
	}
	if err := f.service.PairWords(ctx, first, first); !errors.Is(err, study.ErrSameWord) {
		t.Fatalf("got %v", err)
	}
	if err := f.service.PairWords(ctx, first, 999); !errors.Is(err, study.ErrNotFound) {
		t.Fatalf("got %v", err)
	}
}

func TestPairedWordsComeFirstAmongLookalikesOnceLearned(t *testing.T) {
	f := newFixture(t, 3)
	items := f.queue()
	ids := []int64{items[0].Word.ID, items[1].Word.ID, items[2].Word.ID}
	f.pair(ids[0], ids[1])
	f.pair(ids[0], ids[2])
	for _, id := range ids {
		f.introduce(id)
	}
	f.review(ids[0], study.Recalled)
	f.review(ids[1], study.Recalled)
	if got := f.learned().Lookalikes; len(got) != 2 || got[0].Headword != "word000" || got[0].LooksLike != "word001" {
		t.Fatalf("got %+v", got)
	}
	f.review(ids[2], study.Recalled)
	got := f.learned().Lookalikes
	if len(got) != 3 || got[0].LooksLike != "word002、word001" || got[1].Headword != "word002" || got[2].Headword != "word001" {
		t.Fatalf("got %+v", got)
	}
}

func TestBackupKeepsPairs(t *testing.T) {
	ctx := context.Background()
	f := studied(t)
	items := f.queue()
	first, second := items[0].Word.ID, items[1].Word.ID
	f.pair(first, second)
	backup := f.backup()
	if err := f.service.UnpairWords(ctx, first, second); err != nil {
		t.Fatal(err)
	}
	if _, err := f.service.Restore(ctx, backup); err != nil {
		t.Fatal(err)
	}
	if len(f.pairedWith(first)) != 1 {
		t.Fatal("pair was not restored")
	}
	backup.Pairs = nil
	if _, err := f.service.Restore(ctx, backup); err != nil {
		t.Fatal(err)
	}
	if len(f.pairedWith(first)) != 1 {
		t.Fatal("an older backup removed the pair")
	}
}

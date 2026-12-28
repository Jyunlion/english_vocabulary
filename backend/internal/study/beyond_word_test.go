package study_test

import (
	"context"
	"slices"
	"testing"

	"github.com/Jyunlion/english_vocabulary/backend/internal/book"
	"github.com/Jyunlion/english_vocabulary/backend/internal/book/booktest"
	"github.com/Jyunlion/english_vocabulary/backend/internal/study"
)

func beyondHeadwords(t *testing.T, f *fixture) []string {
	t.Helper()
	beyond, err := f.service.BeyondWords(context.Background())
	if err != nil {
		t.Fatal(err)
	}
	headwords := []string{}
	for _, word := range beyond.Words {
		headwords = append(headwords, word.Headword)
	}
	return headwords
}

func TestWordsBeyondTheBookWaitForTheirAffixes(t *testing.T) {
	ctx := context.Background()
	f := newFixture(t, 1)
	prefix := booktest.File("lantern")
	prefix.Sections[0].Affix = "post-"
	if err := book.NewStore(f.pool).Import(ctx, prefix); err != nil {
		t.Fatal(err)
	}
	if got := beyondHeadwords(t, f); len(got) != 0 {
		t.Fatalf("got %v before any affix is learned", got)
	}
	for _, item := range f.queue() {
		f.learn(item.Word.ID)
	}
	got := beyondHeadwords(t, f)
	if !slices.Equal(got, []string{"postdate", "postwar"}) {
		t.Fatalf("got %v", got)
	}
	if err := f.service.RememberBeyondWord(ctx, "postwar"); err != nil {
		t.Fatal(err)
	}
	if got := beyondHeadwords(t, f); !slices.Equal(got, []string{"postdate"}) {
		t.Fatalf("got %v after postwar is remembered", got)
	}
	f.now = f.now.AddDate(0, 0, 30)
	if got := beyondHeadwords(t, f); !slices.Equal(got, []string{"postwar", "postdate"}) {
		t.Fatalf("got %v a month later", got)
	}
	if err := f.service.ForgetBeyondWord(ctx, "postwar"); err != nil {
		t.Fatal(err)
	}
	if beyond, err := f.service.BeyondWords(ctx); err != nil || beyond.Remembered != 0 || beyond.Waiting != 2 {
		t.Fatalf("got %+v, %v", beyond, err)
	}
}

func TestPlainWordsBeyondTheBookComeLastAfterHalfTheBook(t *testing.T) {
	ctx := context.Background()
	f := newFixture(t, 3)
	prefix := booktest.File("lantern")
	prefix.Sections[0].Affix = "sub-"
	if err := book.NewStore(f.pool).Import(ctx, prefix); err != nil {
		t.Fatal(err)
	}
	place := func(headword string) int { return slices.Index(beyondHeadwords(t, f), headword) }
	learned := 0
	for _, item := range f.queue() {
		if item.Word.Headword == "lantern" {
			f.learn(item.Word.ID)
			learned++
		}
	}
	if learned != 1 || place("subdivide") > place("submerge") {
		t.Fatalf("early on the order is %v", beyondHeadwords(t, f))
	}
	for _, item := range f.queue() {
		f.learn(item.Word.ID)
	}
	if place("subdivide") < place("submerge") || place("subdivide") < 0 {
		t.Fatalf("past half the order is %v", beyondHeadwords(t, f))
	}
}

func TestAWordKnownBeforehandDoesNotTeachItsAffix(t *testing.T) {
	ctx := context.Background()
	f := newFixture(t, 1)
	prefix := booktest.File("lantern", "harbor")
	prefix.Sections[0].Affix = "post-"
	if err := book.NewStore(f.pool).Import(ctx, prefix); err != nil {
		t.Fatal(err)
	}
	var words []study.QueueItem
	for _, item := range f.queue() {
		if item.Section.Affix == "post-" {
			words = append(words, item)
		}
	}
	f.markKnown(words[0].Word.ID)
	if got := beyondHeadwords(t, f); len(got) != 0 {
		t.Fatalf("got %v after only marking a word known", got)
	}
	f.learn(words[1].Word.ID)
	if got := beyondHeadwords(t, f); !slices.Equal(got, []string{"postdate", "postwar"}) {
		t.Fatalf("got %v", got)
	}
}

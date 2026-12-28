package book_test

import (
	"context"
	"slices"
	"strings"
	"testing"

	"github.com/Jyunlion/english_vocabulary/backend/internal/book"
	"github.com/Jyunlion/english_vocabulary/backend/internal/book/booktest"
	"github.com/Jyunlion/english_vocabulary/backend/internal/postgres/postgrestest"
)

func TestExamplesKeepThePhrasesTheBookUnderlines(t *testing.T) {
	ctx := context.Background()
	store := book.NewStore(postgrestest.New(t))
	file := booktest.File("lantern")
	want := []book.Span{{Start: 0, End: 9}, {Start: 10, End: 13}}
	file.Sections[0].Words[0].Examples[0].Underlines = want
	parsed, err := book.Parse(strings.NewReader(booktest.Encode(t, file)))
	if err != nil {
		t.Fatal(err)
	}
	if err := store.Import(ctx, parsed); err != nil {
		t.Fatal(err)
	}
	sections, err := store.Sections(ctx)
	if err != nil {
		t.Fatal(err)
	}
	words, err := store.Words(ctx, sections[0].WordIDs)
	if err != nil || !slices.Equal(words[0].Examples[0].Underlines, want) {
		t.Fatalf("got %+v, %v", words, err)
	}
}

func TestUnderlinesOutsideTheExampleAreRejected(t *testing.T) {
	for _, underlines := range [][]book.Span{{{Start: 5, End: 5}}, {{Start: -1, End: 3}}, {{Start: 0, End: 99}}, {{Start: 4, End: 8}, {Start: 6, End: 9}}} {
		file := booktest.File("lantern")
		file.Sections[0].Words[0].Examples[0].Underlines = underlines
		if _, err := book.Parse(strings.NewReader(booktest.Encode(t, file))); err == nil {
			t.Errorf("accepted %v", underlines)
		}
	}
}

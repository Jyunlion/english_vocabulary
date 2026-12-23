package book_test

import (
	"context"
	"testing"

	"github.com/Jyunlion/english_vocabulary/backend/internal/book"
	"github.com/Jyunlion/english_vocabulary/backend/internal/book/booktest"
	"github.com/Jyunlion/english_vocabulary/backend/internal/postgres/postgrestest"
)

func TestInflectedFormsFindTheirWord(t *testing.T) {
	ctx := context.Background()
	store := book.NewStore(postgrestest.New(t))
	if err := store.Import(ctx, booktest.File("recycle", "occur", "nullify", "variety", "diminish", "gentle")); err != nil {
		t.Fatal(err)
	}
	for typed, want := range map[string]string{
		"Recycling": "recycle", "recycled": "recycle", "occurred": "occur", "nullified": "nullify",
		"varieties": "variety", "diminishing": "diminish", "diminishes": "diminish", "gently": "gentle", "sing": "",
	} {
		ids, err := store.Search(ctx, typed, 5)
		if err != nil {
			t.Fatal(err)
		}
		words, err := store.Words(ctx, ids)
		if err != nil {
			t.Fatal(err)
		}
		got := ""
		if len(words) > 0 {
			got = words[0].Headword
		}
		if got != want {
			t.Errorf("%s: got %q, want %q", typed, got, want)
		}
	}
}

func TestRelatedMatchNamesTheTermThatWasFound(t *testing.T) {
	word := book.Word{Headword: "unfilled", Detail: book.Detail{Related: []book.Related{{Relation: "derivative", Term: "fill"}, {Relation: "synonym", Term: "vacant"}, {Relation: "synonym", Term: "not full"}}}}
	for typed, want := range map[string]string{"filled": "fill", "Vacant": "vacant", "vac": "vacant", "full": "not full", "ull": "", "unfilled": "", "unf": "", "空": ""} {
		got := ""
		if related := word.RelatedMatch(typed); related != nil {
			got = related.Term
		}
		if got != want {
			t.Errorf("%s: got %q, want %q", typed, got, want)
		}
	}
}

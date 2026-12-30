package book_test

import (
	"context"
	"slices"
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
	word := book.Word{Headword: "unfilled", Detail: book.Detail{
		Senses:  []book.Sense{{Meaning: "空著的"}},
		Related: []book.Related{{Relation: "derivative", Term: "fill", Meaning: "裝滿"}, {Relation: "synonym", Term: "vacant", Meaning: "空著的；空缺"}, {Relation: "synonym", Term: "not full"}},
	}}
	for typed, want := range map[string]string{"filled": "fill", "Vacant": "vacant", "vac": "vacant", "full": "not full", "ull": "", "unfilled": "", "unf": "", "空": "", "裝滿": "fill", "空缺": "vacant"} {
		got := ""
		if related := word.RelatedMatch(typed); related != nil {
			got = related.Term
		}
		if got != want {
			t.Errorf("%s: got %q, want %q", typed, got, want)
		}
	}
}

func TestChineseMeaningsComeClosestFirst(t *testing.T) {
	ctx := context.Background()
	store := book.NewStore(postgrestest.New(t))
	file := booktest.File("almost", "exact", "relative", "glossed", "other")
	file.Sections[0].Words[0].Senses[0].Meaning = "借用品"
	file.Sections[0].Words[1].Senses[0].Meaning = "租；借用"
	file.Sections[0].Words[2].Related = []book.Related{{Relation: "derivative", Term: "borrowing", Meaning: "借用"}}
	file.Sections[0].Words[3].Related = []book.Related{{Relation: "synonym", Term: "borrow"}}
	file.Glosses = []book.Gloss{{Word: "borrow", Meaning: "借用"}}
	if err := store.Import(ctx, file); err != nil {
		t.Fatal(err)
	}
	ids, err := store.Search(ctx, "借用", 10)
	if err != nil {
		t.Fatal(err)
	}
	words, err := store.Words(ctx, ids)
	if err != nil {
		t.Fatal(err)
	}
	found := []string{}
	for _, word := range words {
		found = append(found, word.Headword)
	}
	if want := []string{"exact", "almost", "glossed", "relative"}; !slices.Equal(found, want) {
		t.Fatalf("got %v, want %v", found, want)
	}
	if via := words[2].RelatedMatch("借用"); via == nil || via.Term != "borrow" {
		t.Fatalf("got %+v", via)
	}
}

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
		ids, err := store.Uninflected(ctx, typed, 5)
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

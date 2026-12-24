package book_test

import (
	"context"
	"strings"
	"testing"

	"github.com/Jyunlion/english_vocabulary/backend/internal/book"
	"github.com/Jyunlion/english_vocabulary/backend/internal/book/booktest"
	"github.com/Jyunlion/english_vocabulary/backend/internal/postgres/postgrestest"
)

func TestWordsSayHowCommonTheyAre(t *testing.T) {
	ctx := context.Background()
	store := book.NewStore(postgrestest.New(t))
	if err := store.Import(ctx, booktest.File("lantern", "boat", "harbor")); err != nil {
		t.Fatal(err)
	}
	for _, content := range []string{
		`{"frequencies": [{"headword": "harbor", "level": "common"}]}`,
		`{"frequencies": [{"headword": "lantern", "level": "rare"}, {"headword": "boat", "level": "common"}]}`,
	} {
		file, err := book.Parse(strings.NewReader(content))
		if err != nil {
			t.Fatal(err)
		}
		if err := store.Import(ctx, file); err != nil {
			t.Fatal(err)
		}
	}
	for headword, want := range map[string]string{"lantern": "rare", "boat": "common", "harbor": ""} {
		ids, err := store.Search(ctx, headword, 1)
		if err != nil || len(ids) != 1 {
			t.Fatalf("search %q: %v, %v", headword, ids, err)
		}
		words, err := store.Words(ctx, ids)
		if err != nil || words[0].Frequency != want {
			t.Errorf("%s: got %q, %v, want %q", headword, words[0].Frequency, err, want)
		}
	}
}

func TestInvalidFrequenciesAreRejected(t *testing.T) {
	for _, content := range []string{
		`{"frequencies": [{"headword": "", "level": "rare"}]}`,
		`{"frequencies": [{"headword": "boat", "level": "medium"}]}`,
		`{"frequencies": [{"headword": "boat", "level": "rare"}, {"headword": "boat", "level": "common"}]}`,
	} {
		if _, err := book.Parse(strings.NewReader(content)); err == nil {
			t.Errorf("accepted %s", content)
		}
	}
}

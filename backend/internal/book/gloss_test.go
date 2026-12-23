package book_test

import (
	"context"
	"strings"
	"testing"

	"github.com/Jyunlion/english_vocabulary/backend/internal/book"
	"github.com/Jyunlion/english_vocabulary/backend/internal/book/booktest"
	"github.com/Jyunlion/english_vocabulary/backend/internal/postgres/postgrestest"
)

func TestGlossesFillInWordsFromTheBook(t *testing.T) {
	ctx := context.Background()
	store := book.NewStore(postgrestest.New(t))
	for _, content := range []string{
		`{"glosses": [{"word": "old", "meaning": "舊的"}]}`,
		`{"glosses": [{"word": "harbor", "meaning": "港口"}, {"word": "boat", "meaning": "船"}]}`,
	} {
		file, err := book.Parse(strings.NewReader(content))
		if err != nil {
			t.Fatal(err)
		}
		if err := store.Import(ctx, file); err != nil {
			t.Fatal(err)
		}
	}
	if err := store.Import(ctx, booktest.File("lantern", "boat")); err != nil {
		t.Fatal(err)
	}
	glosses, err := store.Glosses(ctx)
	if err != nil || glosses["harbor"] != "港口" || glosses["boat"] != "船" || glosses["lantern"] == "" || glosses["old"] != "" {
		t.Fatalf("got %v, %v", glosses, err)
	}
}

func TestInvalidGlossesAreRejected(t *testing.T) {
	for _, content := range []string{
		`{"glosses": [{"word": "Harbor", "meaning": "港口"}]}`,
		`{"glosses": [{"word": "harbor", "meaning": ""}]}`,
		`{"glosses": [{"word": "harbor", "meaning": "港口"}, {"word": "harbor", "meaning": "海港"}]}`,
	} {
		if _, err := book.Parse(strings.NewReader(content)); err == nil {
			t.Errorf("accepted %s", content)
		}
	}
}

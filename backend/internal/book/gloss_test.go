package book_test

import (
	"context"
	"maps"
	"strings"
	"testing"

	"github.com/Jyunlion/english_vocabulary/backend/internal/book"
	"github.com/Jyunlion/english_vocabulary/backend/internal/postgres/postgrestest"
)

func TestReadingsExplainPlainWords(t *testing.T) {
	ctx := context.Background()
	store := book.NewStore(postgrestest.New(t))
	for _, content := range []string{
		`{"glosses": [{"word": "old", "meaning": "舊的"}]}`,
		`{"glosses": [{"word": "harbor", "meaning": "港口"}, {"word": "boat", "meaning": "船"}, {"word": "unused", "meaning": "沒用到"}]}`,
	} {
		file, err := book.Parse(strings.NewReader(content))
		if err != nil {
			t.Fatal(err)
		}
		if err := store.Import(ctx, file); err != nil {
			t.Fatal(err)
		}
	}
	id, err := store.AddArticle(ctx, book.Article{Title: "Boats", Text: "Boats left the old harbor.\nSee https://boat.example too."})
	if err != nil {
		t.Fatal(err)
	}
	reading, err := store.Reading(ctx, id)
	if err != nil || !maps.Equal(reading.Glosses, map[string]string{"boats": "船", "harbor": "港口"}) {
		t.Fatalf("got %+v, %v", reading.Glosses, err)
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

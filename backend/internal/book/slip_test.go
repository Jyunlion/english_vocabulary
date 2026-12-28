package book_test

import (
	"context"
	"errors"
	"testing"

	"github.com/Jyunlion/english_vocabulary/backend/internal/book"
	"github.com/Jyunlion/english_vocabulary/backend/internal/book/booktest"
	"github.com/Jyunlion/english_vocabulary/backend/internal/postgres/postgrestest"
)

func TestArticlePointsOutWrongPrepositions(t *testing.T) {
	ctx := context.Background()
	store := book.NewStore(postgrestest.New(t))
	if err := store.Import(ctx, booktest.File("lantern")); err != nil {
		t.Fatal(err)
	}
	id, err := store.AddArticle(ctx, book.Article{Title: "Report", Text: "Hello all.\nIt’s done: we collaborated  to the design team."})
	if err != nil {
		t.Fatal(err)
	}
	reading, err := store.Reading(ctx, id)
	if err != nil {
		t.Fatal(err)
	}
	want := book.Slip{Paragraph: 2, Span: book.Span{Start: 14, End: 29}, Word: "collaborate", Used: "to", Instead: "with"}
	if len(reading.Slips) != 1 || reading.Slips[0] != want {
		t.Fatalf("got %+v", reading.Slips)
	}
	for text, slips := range map[string]int{
		"We discussed about the plan.":                 1,
		"We collaborated to build a bridge.":           0,
		"We collaborated with the design team.":        0,
		"We discussed on Monday what to do.":           0,
		"I insist. To the left you see a lake.":        0,
		"Please discuss, about noon, what to do next.": 0,
		"She is married to a doctor.":                  0,
		"It depends of the weather and of him":         1,
	} {
		if err := store.UpdateArticle(ctx, id, book.Article{Title: "Report", Text: text}); err != nil {
			t.Fatal(err)
		}
		if reading, err = store.Reading(ctx, id); err != nil || len(reading.Slips) != slips {
			t.Errorf("%s: got %+v, %v", text, reading.Slips, err)
		}
	}
}

func TestOnlyArticlesCanBeChanged(t *testing.T) {
	ctx := context.Background()
	store := book.NewStore(postgrestest.New(t))
	file := booktest.File("lantern")
	file.Readings = []book.ImportReading{{Title: "A Walk", Translation: "散步", Page: 1, Extra: true, Paragraphs: []book.Paragraph{{Text: "We are late. The meeting moved.", Translation: "我們遲到了。會議延後了。"}}}}
	if err := store.Import(ctx, file); err != nil {
		t.Fatal(err)
	}
	if err := store.UpdateArticle(ctx, 1, book.Article{Title: "Mine", Text: "Hello."}); !errors.Is(err, book.ErrNotFound) {
		t.Fatalf("got %v", err)
	}
	id, err := store.AddArticle(ctx, book.Article{Title: "Mine", Text: "Hello."})
	if err != nil {
		t.Fatal(err)
	}
	if err := store.UpdateArticle(ctx, id, book.Article{Title: "A Walk", Text: "Hello."}); !errors.Is(err, book.ErrTitleTaken) {
		t.Fatalf("got %v", err)
	}
	if err := store.UpdateArticle(ctx, id, book.Article{Text: "The schedule changed again."}); err != nil {
		t.Fatal(err)
	}
	reading, err := store.Reading(ctx, id)
	if err != nil || reading.Title != "The schedule changed again." || reading.WordCount != 4 {
		t.Fatalf("got %+v, %v", reading, err)
	}

	for query, want := range map[string][]book.Passage{
		"延後":         {{ReadingID: 1, Text: "The meeting moved.", Translation: "會議延後了。"}},
		"Schedule":   {{ReadingID: id, Text: "The schedule changed again."}},
		"moved":      {},
		"後":          {},
		"會議延後了。我們沒有": {},
	} {
		found, err := store.Passages(ctx, query)
		if err != nil || len(found) != len(want) || (len(want) > 0 && found[0] != want[0]) {
			t.Errorf("%s: got %+v, %v", query, found, err)
		}
	}
}

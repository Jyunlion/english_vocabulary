package book_test

import (
	"context"
	"errors"
	"slices"
	"strings"
	"testing"

	"github.com/Jyunlion/english_vocabulary/backend/internal/book"
	"github.com/Jyunlion/english_vocabulary/backend/internal/book/booktest"
	"github.com/Jyunlion/english_vocabulary/backend/internal/postgres/postgrestest"
)

func TestArticleMarksWordsFromTheBook(t *testing.T) {
	ctx := context.Background()
	store := book.NewStore(postgrestest.New(t))
	file := booktest.File("lantern", "carry")
	if err := store.Import(ctx, file); err != nil {
		t.Fatal(err)
	}
	id, err := store.AddArticle(ctx, book.Article{Title: "  Night   Walk ", Text: "She  carried a Lantern.\r\n\r\nThe lanterns glow.\nNo match here."})
	if err != nil {
		t.Fatal(err)
	}
	reading, err := store.Reading(ctx, id)
	if err != nil || reading.Title != "Night Walk" || !reading.Own || len(reading.Paragraphs) != 3 {
		t.Fatalf("got %+v, %v", reading, err)
	}
	if first := reading.Paragraphs[0]; first.Text != "She carried a Lantern." || !slices.Equal(first.Focus, []string{"carried", "Lantern"}) {
		t.Fatalf("got %+v", first)
	}
	if last := reading.Paragraphs[2]; len(last.Focus) != 0 {
		t.Fatalf("got %+v", last)
	}
	ids, err := store.ReadingWordIDs(ctx, id)
	if err != nil || len(ids) != 2 {
		t.Fatalf("got %v, %v", ids, err)
	}
}

func TestArticleTitlesAreUniqueAndImportsKeepArticles(t *testing.T) {
	ctx := context.Background()
	store := book.NewStore(postgrestest.New(t))
	if _, err := store.AddArticle(ctx, book.Article{Title: "A Pen", Text: "Mine."}); err != nil {
		t.Fatal(err)
	}
	if _, err := store.AddArticle(ctx, book.Article{Title: "A Pen", Text: "Again."}); !errors.Is(err, book.ErrTitleTaken) {
		t.Fatalf("got %v", err)
	}
	file, err := book.Parse(strings.NewReader(readingFile))
	if err != nil {
		t.Fatal(err)
	}
	if err := store.Import(ctx, file); err != nil {
		t.Fatal(err)
	}
	reading, err := store.Reading(ctx, 1)
	if err != nil || reading.Paragraphs[0].Text != "Mine." {
		t.Fatalf("got %+v, %v", reading, err)
	}
}

func TestOnlyArticlesCanBeDeleted(t *testing.T) {
	ctx := context.Background()
	store := book.NewStore(postgrestest.New(t))
	file, err := book.Parse(strings.NewReader(readingFile))
	if err != nil {
		t.Fatal(err)
	}
	if err := store.Import(ctx, file); err != nil {
		t.Fatal(err)
	}
	if err := store.DeleteArticle(ctx, 1); !errors.Is(err, book.ErrNotFound) {
		t.Fatalf("got %v", err)
	}
	id, err := store.AddArticle(ctx, book.Article{Title: "Mine", Text: "Hello."})
	if err != nil {
		t.Fatal(err)
	}
	if err := store.DeleteArticle(ctx, id); err != nil {
		t.Fatal(err)
	}
	if _, err := store.Reading(ctx, id); !errors.Is(err, book.ErrNotFound) {
		t.Fatalf("got %v", err)
	}
}

func TestArticleNeedsATitleAndEnglishText(t *testing.T) {
	for _, article := range []book.Article{
		{Text: "Hello."}, {Title: "空白", Text: " \n"}, {Title: "中文", Text: "只有中文。"},
		{Title: strings.Repeat("a", 201), Text: "Hello."}, {Title: "Long", Text: strings.Repeat("a", 50_001)},
	} {
		if err := article.Validate(); !errors.Is(err, book.ErrInvalidArticle) {
			t.Errorf("%.10s: got %v", article.Title, err)
		}
	}
}

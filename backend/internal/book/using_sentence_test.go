package book_test

import (
	"context"
	"testing"

	"github.com/Jyunlion/english_vocabulary/backend/internal/book"
	"github.com/Jyunlion/english_vocabulary/backend/internal/book/booktest"
	"github.com/Jyunlion/english_vocabulary/backend/internal/postgres/postgrestest"
)

func TestParagraphsUsingAWord(t *testing.T) {
	ctx := context.Background()
	store := book.NewStore(postgrestest.New(t))
	story := func(title, translation string, page int, texts ...string) book.ImportReading {
		paragraphs := []book.Paragraph{}
		for _, text := range texts {
			paragraphs = append(paragraphs, book.Paragraph{Text: text, Translation: "中文。"})
		}
		return book.ImportReading{Title: title, Translation: translation, Page: page, Extra: true, Paragraphs: paragraphs}
	}
	file := booktest.File("lantern")
	file.Readings = []book.ImportReading{
		story("Late Boat", "晚到的船", 9, "We postponed the trip."),
		story("Rain", "下雨", 2, "It rained.", "They Postpone everything.", "She postpones it again."),
		story("Outpost", "哨站", 1, "The outpostponed is not a word."),
		story("Episode 1", "第 1 集（連載）", 1, "We postponed the duel."),
	}
	if err := store.Import(ctx, file); err != nil {
		t.Fatal(err)
	}
	if _, err := store.AddArticle(ctx, book.Article{Title: "Mine", Text: "Please postpone it."}); err != nil {
		t.Fatal(err)
	}
	found, err := store.ParagraphsUsing(ctx, []string{"postpone", "postpones", "postponed"})
	if err != nil {
		t.Fatal(err)
	}
	got := []string{}
	for _, paragraph := range found {
		got = append(got, paragraph.Title+": "+paragraph.Text)
	}
	want := []string{"Mine: Please postpone it.", "Rain: They Postpone everything.", "Late Boat: We postponed the trip."}
	if len(got) != len(want) {
		t.Fatalf("got %q", got)
	}
	for i := range want {
		if got[i] != want[i] {
			t.Errorf("got %q, want %q", got[i], want[i])
		}
	}
}

package book_test

import (
	"context"
	"testing"

	"github.com/Jyunlion/english_vocabulary/backend/internal/book"
	"github.com/Jyunlion/english_vocabulary/backend/internal/book/booktest"
	"github.com/Jyunlion/english_vocabulary/backend/internal/postgres/postgrestest"
)

func TestWordsCarryTheirSentenceFromAStory(t *testing.T) {
	ctx := context.Background()
	store := book.NewStore(postgrestest.New(t))
	file := booktest.File("lantern", "carry", "kettle", "camp", "smoke", "ash")
	file.Readings = []book.ImportReading{
		{Title: "Camp", Translation: "露營", Page: 9, Extra: true, Paragraphs: []book.Paragraph{{
			Text:        "The camper met Mr. Lin. “Who carried the lanterns?” She did! Then rain fell at the camp.",
			Translation: "她帶了燈籠。",
			Focus:       []string{"carried", "lanterns", "camp"},
		}}},
		{Title: "Fire", Translation: "火", Page: 10, Extra: true, Paragraphs: []book.Paragraph{{
			Text:        "He said, “We could all see smoke. It turned into cold ash.”",
			Translation: "她帶了燈籠。",
			Focus:       []string{"smoke", "ash"},
		}}},
		{Title: "From the book", Translation: "書裡的", Page: 1, Paragraphs: []book.Paragraph{{Text: "A kettle.", Translation: "水壺。", Focus: []string{"kettle"}}}},
	}
	if err := store.Import(ctx, file); err != nil {
		t.Fatal(err)
	}
	sections, err := store.Sections(ctx)
	if err != nil {
		t.Fatal(err)
	}
	words, err := store.Words(ctx, sections[0].WordIDs)
	if err != nil {
		t.Fatal(err)
	}
	want := map[string]string{"lantern": "“Who carried the lanterns?” She did!", "carry": "“Who carried the lanterns?” She did!", "kettle": "", "camp": "Then rain fell at the camp.",
		"smoke": "He said, “We could all see smoke.”", "ash": "“It turned into cold ash.”"}
	for _, word := range words {
		got := ""
		if word.Story != nil {
			got = word.Story.Text
			if word.Story.ParagraphTranslation != "她帶了燈籠。" {
				t.Errorf("%s: got paragraph translation %q", word.Headword, word.Story.ParagraphTranslation)
			}
		}
		if got != want[word.Headword] {
			t.Errorf("%s: got %q", word.Headword, got)
		}
	}
}

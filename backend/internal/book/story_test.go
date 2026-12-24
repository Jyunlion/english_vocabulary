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
	file := booktest.File("lantern", "carry", "kettle", "camp", "smoke", "ash", "rope")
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
		{Title: "Rope", Translation: "繩子", Page: 11, Extra: true, Paragraphs: []book.Paragraph{{
			Text:        "“They ran. They held a rope that was much longer than the bridge itself.”",
			Translation: "她帶了燈籠。",
			Focus:       []string{"rope"},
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
	question := "The camper met Mr. Lin. “Who carried the lanterns?” She did!"
	fire := "He said, “We could all see smoke. It turned into cold ash.”"
	want := map[string]string{"lantern": question, "carry": question, "kettle": "", "camp": "“Who carried the lanterns?” She did! Then rain fell at the camp.",
		"smoke": fire, "ash": fire, "rope": "“They held a rope that was much longer than the bridge itself.”"}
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

func TestStorySentencesFollowANewImport(t *testing.T) {
	ctx := context.Background()
	store := book.NewStore(postgrestest.New(t))
	file := booktest.File("lantern")
	for _, text := range []string{"We carried one old lantern up the long hill that night.", "Nobody had seen the green lantern since the end of winter."} {
		file.Readings = []book.ImportReading{{Title: "Camp", Translation: "露營", Page: 1, Extra: true, Paragraphs: []book.Paragraph{{Text: text, Translation: "燈籠。", Focus: []string{"lantern"}}}}}
		if err := store.Import(ctx, file); err != nil {
			t.Fatal(err)
		}
		sections, err := store.Sections(ctx)
		if err != nil {
			t.Fatal(err)
		}
		for range 2 {
			words, err := store.Words(ctx, sections[0].WordIDs)
			if err != nil {
				t.Fatal(err)
			}
			if words[0].Story.Text != text {
				t.Fatalf("got %q, want %q", words[0].Story.Text, text)
			}
		}
	}
}

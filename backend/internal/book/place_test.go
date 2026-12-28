package book_test

import (
	"context"
	"slices"
	"testing"

	"github.com/Jyunlion/english_vocabulary/backend/internal/book"
	"github.com/Jyunlion/english_vocabulary/backend/internal/book/booktest"
	"github.com/Jyunlion/english_vocabulary/backend/internal/postgres/postgrestest"
)

func TestSearchFindsPagesTracksAndPhrases(t *testing.T) {
	ctx := context.Background()
	store := book.NewStore(postgrestest.New(t))
	file := booktest.File("lantern", "harbor", "bridge")
	file.Sections[0].Words[1].Page = 1
	file.Sections[0].Words[2].Track = 59
	file.Sections[0].Words[2].Examples[0].Text = "They don't mind the old stone bridge."
	file.Collocations = []book.ImportPattern{{Headword: "lantern", Pattern: book.Pattern{
		PatternSentence: book.PatternSentence{Text: "We light a lantern.", Translation: "我們點燈籠。", Focus: []string{"light"}},
		Phrase:          "light a lantern", Meaning: "點燈籠", Wrong: []string{"make", "do", "burn"},
	}}}
	if err := store.Import(ctx, file); err != nil {
		t.Fatal(err)
	}
	for typed, want := range map[string][]string{
		"1": {"lantern", "harbor"}, "第1頁": {"lantern", "harbor"}, "第 3 頁": {"bridge"}, "p.3": {"bridge"}, "P 3": {"bridge"},
		"第9頁": nil, "059": {"bridge"}, "MP3 059": {"bridge"}, "mp3 59": {"bridge"}, "MP3 002": nil,
		"Old Stone Bridge": {"bridge"}, "don’t mind": {"bridge"}, "Light a lantern": {"lantern"}, "stone": nil, "old boat": nil,
	} {
		ids, err := store.Search(ctx, typed, 5)
		if err != nil {
			t.Fatalf("%q: %v", typed, err)
		}
		words, err := store.Words(ctx, ids)
		if err != nil {
			t.Fatal(err)
		}
		var got []string
		for _, word := range words {
			got = append(got, word.Headword)
		}
		if !slices.Equal(got, want) {
			t.Errorf("%q: got %v, want %v", typed, got, want)
		}
	}
	if similar, err := store.Similar(ctx, "第9頁"); err != nil || len(similar) != 0 {
		t.Errorf("got %v, %v for a page without words", similar, err)
	}
}

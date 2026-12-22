package book_test

import (
	"context"
	"errors"
	"strings"
	"testing"

	"github.com/Jyunlion/english_vocabulary/backend/internal/book"
	"github.com/Jyunlion/english_vocabulary/backend/internal/book/booktest"
	"github.com/Jyunlion/english_vocabulary/backend/internal/postgres/postgrestest"
)

const readingFile = `{"readings":[
	{"title":"A Later Walk","translation":"後來的散步","page":20,"paragraphs":[{"text":"We walk.","translation":"我們散步。"}]},
	{"title":"A Pen","translation":"一枝筆","page":10,"paragraphs":[{"text":"The pen is refillable.","translation":"這枝筆可以換筆芯。","focus":["refillable"]}]}
]}`

func TestReadingsAreListedByPageAndReplacedOnReimport(t *testing.T) {
	ctx := context.Background()
	store := book.NewStore(postgrestest.New(t))
	for _, content := range []string{readingFile, strings.Replace(readingFile, "一枝筆", "一枝好筆", 1)} {
		file, err := book.Parse(strings.NewReader(content))
		if err != nil {
			t.Fatal(err)
		}
		if err := store.Import(ctx, file); err != nil {
			t.Fatal(err)
		}
	}
	titles, err := store.Readings(ctx)
	if err != nil || len(titles) != 2 || titles[0].Translation != "一枝好筆" {
		t.Fatalf("got %+v, %v", titles, err)
	}
	reading, err := store.Reading(ctx, titles[0].ID)
	if err != nil || len(reading.Paragraphs) != 1 || reading.Paragraphs[0].Focus[0] != "refillable" {
		t.Fatalf("got %+v, %v", reading, err)
	}
	if _, err := store.Reading(ctx, 999); !errors.Is(err, book.ErrNotFound) {
		t.Fatalf("got %v", err)
	}
}

func TestReadingFocusMustBeInTheText(t *testing.T) {
	_, err := book.Parse(strings.NewReader(strings.Replace(readingFile, `["refillable"]`, `["missing"]`, 1)))
	if err == nil {
		t.Fatal("expected an error")
	}
}

func TestReadingWordsFollowInflectionAndPreferPagesAlreadyReached(t *testing.T) {
	ctx := context.Background()
	store := book.NewStore(postgrestest.New(t))
	file := booktest.File("lantern", "kettle", "carry")
	later := booktest.File("lantern").Sections[0]
	later.Affix, later.Words[0].Page = "later-", 9
	file.Sections = append(file.Sections, later)
	file.Readings = []book.ImportReading{{Title: "Camp", Translation: "露營", Page: 5, Extra: true, Paragraphs: []book.Paragraph{
		{Text: "She carried Lanterns and a pot.", Translation: "她帶了燈籠和鍋子。", Focus: []string{"carried", "Lanterns", "pot"}},
	}}}
	if err := store.Import(ctx, file); err != nil {
		t.Fatal(err)
	}
	ids, err := store.ReadingWordIDs(ctx, 1)
	if err != nil {
		t.Fatal(err)
	}
	words, err := store.Words(ctx, ids)
	if err != nil || len(words) != 2 || words[0].Headword != "lantern" || words[0].Page != 1 || words[1].Headword != "carry" {
		t.Fatalf("got %+v, %v", words, err)
	}
}

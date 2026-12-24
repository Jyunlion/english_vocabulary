package book_test

import (
	"context"
	"strings"
	"testing"

	"github.com/Jyunlion/english_vocabulary/backend/internal/book"
	"github.com/Jyunlion/english_vocabulary/backend/internal/postgres/postgrestest"
)

func TestMixUpsComeWithTheOtherWordsOfTheBook(t *testing.T) {
	ctx := context.Background()
	store := book.NewStore(postgrestest.New(t))
	const mixUps = `{"mixUps":[{"headwords":["alpha","beta"],"tip":"先看第一個字母"},{"headwords":["alpha","beta","missing"],"tip":"再看最後一個字母"},{"headwords":["alpha","missing"],"tip":"書裡沒有另一個"}]}`
	for _, content := range []string{mixUps, mixUps, sentenceFile} {
		file, err := book.Parse(strings.NewReader(content))
		if err != nil {
			t.Fatal(err)
		}
		if err := store.Import(ctx, file); err != nil {
			t.Fatal(err)
		}
	}
	sections, err := store.Sections(ctx)
	if err != nil {
		t.Fatal(err)
	}
	words, err := store.Words(ctx, sections[0].WordIDs)
	if err != nil {
		t.Fatal(err)
	}
	got := words[0].MixUps
	if len(got) != 2 || got[0].Tip != "先看第一個字母" || got[1].Tip != "再看最後一個字母" || len(got[1].Others) != 1 {
		t.Fatalf("got %+v", got)
	}
	if other := got[0].Others[0]; other.Headword != "beta" || other.Meaning != "乙" || len(other.WordIDs) != 1 || other.WordIDs[0] != words[1].ID {
		t.Errorf("got %+v", other)
	}
}

func TestInvalidMixUpsAreRejected(t *testing.T) {
	for name, mixUp := range map[string]string{
		"one word":           `{"headwords":["alpha"],"tip":"看字首"}`,
		"the same word":      `{"headwords":["alpha","alpha"],"tip":"看字首"}`,
		"too many words":     `{"headwords":["a","b","c","d","e"],"tip":"看字首"}`,
		"an empty word":      `{"headwords":["alpha",""],"tip":"看字首"}`,
		"no tip":             `{"headwords":["alpha","beta"],"tip":""}`,
		"an unknown setting": `{"headwords":["alpha","beta"],"tip":"看字首","note":"x"}`,
	} {
		if _, err := book.Parse(strings.NewReader(`{"mixUps":[` + mixUp + `]}`)); err == nil {
			t.Errorf("accepted %s", name)
		}
	}
}

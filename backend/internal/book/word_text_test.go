package book_test

import (
	"context"
	"strings"
	"testing"

	"github.com/Jyunlion/english_vocabulary/backend/internal/book"
	"github.com/Jyunlion/english_vocabulary/backend/internal/postgres/postgrestest"
)

func TestOriginsAndUsageNotesComeWithTheirWords(t *testing.T) {
	ctx := context.Background()
	store := book.NewStore(postgrestest.New(t))
	for _, content := range []string{`{"origins":[{"headword":"alpha","text":"舊的說明"}]}`, sentenceFile, `{"origins":[{"headword":"alpha","text":"從第一個開始"},{"headword":"missing","text":"書裡沒有"}]}`, `{"usageNotes":[{"headword":"beta","text":"很正式的說法"}]}`} {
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
	if words[0].UsageNote != "" || words[1].UsageNote != "很正式的說法" {
		t.Errorf("got usage notes %q and %q", words[0].UsageNote, words[1].UsageNote)
	}
	if words[0].Origin != "從第一個開始" || words[1].Origin != "" {
		t.Errorf("got %q and %q", words[0].Origin, words[1].Origin)
	}
}

func TestInvalidWordTextsAreRejected(t *testing.T) {
	for _, text := range []string{`{"headword":"","text":"說明"}`, `{"headword":"alpha","text":""}`} {
		for _, kind := range []string{"origins", "usageNotes"} {
			if _, err := book.Parse(strings.NewReader(`{"` + kind + `":[` + text + `]}`)); err == nil {
				t.Errorf("accepted %s %s", kind, text)
			}
		}
	}
}

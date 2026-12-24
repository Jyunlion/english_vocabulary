package book_test

import (
	"context"
	"strings"
	"testing"

	"github.com/Jyunlion/english_vocabulary/backend/internal/book"
	"github.com/Jyunlion/english_vocabulary/backend/internal/postgres/postgrestest"
)

func TestOriginsComeWithTheirWords(t *testing.T) {
	ctx := context.Background()
	store := book.NewStore(postgrestest.New(t))
	for _, content := range []string{`{"origins":[{"headword":"alpha","text":"舊的說明"}]}`, sentenceFile, `{"origins":[{"headword":"alpha","text":"從第一個開始"},{"headword":"missing","text":"書裡沒有"}]}`} {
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
	if words[0].Origin != "從第一個開始" || words[1].Origin != "" {
		t.Errorf("got %q and %q", words[0].Origin, words[1].Origin)
	}
}

func TestInvalidOriginsAreRejected(t *testing.T) {
	for _, origin := range []string{`{"headword":"","text":"說明"}`, `{"headword":"alpha","text":""}`} {
		if _, err := book.Parse(strings.NewReader(`{"origins":[` + origin + `]}`)); err == nil {
			t.Errorf("accepted %s", origin)
		}
	}
}

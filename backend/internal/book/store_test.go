package book_test

import (
	"context"
	"testing"

	"github.com/Jyunlion/english_vocabulary/backend/internal/book"
	"github.com/Jyunlion/english_vocabulary/backend/internal/book/booktest"
	"github.com/Jyunlion/english_vocabulary/backend/internal/postgres/postgrestest"
)

func headwords(t *testing.T, store *book.Store) []string {
	t.Helper()
	sections, err := store.Sections(context.Background())
	if err != nil || len(sections) != 1 {
		t.Fatalf("sections %v, %v", sections, err)
	}
	words, err := store.Words(context.Background(), sections[0].WordIDs)
	if err != nil {
		t.Fatal(err)
	}
	var names []string
	for _, word := range words {
		names = append(names, word.Headword)
	}
	return names
}

func TestReimportKeepsIDsAndFollowsFile(t *testing.T) {
	ctx := context.Background()
	store := book.NewStore(postgrestest.New(t))
	if err := store.Import(ctx, booktest.File("alpha", "beta", "gamma")); err != nil {
		t.Fatal(err)
	}
	before, err := store.Sections(ctx)
	if err != nil {
		t.Fatal(err)
	}
	if err := store.Import(ctx, booktest.File("beta", "alpha")); err != nil {
		t.Fatal(err)
	}
	after, err := store.Sections(ctx)
	if err != nil {
		t.Fatal(err)
	}
	if got := headwords(t, store); len(got) != 2 || got[0] != "beta" || got[1] != "alpha" {
		t.Fatalf("got %v", got)
	}
	if before[0].WordIDs[0] != after[0].WordIDs[1] {
		t.Fatal("word id changed on reimport")
	}
}

func TestImportKeepsWordsWithProgress(t *testing.T) {
	ctx := context.Background()
	pool := postgrestest.New(t)
	store := book.NewStore(pool)
	if err := store.Import(ctx, booktest.File("alpha", "beta")); err != nil {
		t.Fatal(err)
	}
	if _, err := pool.Exec(ctx, `
		INSERT INTO cards (word_id, introduced_on, due_on)
		SELECT id, current_date, current_date FROM words WHERE headword = 'beta'`); err != nil {
		t.Fatal(err)
	}
	if err := store.Import(ctx, booktest.File("alpha")); err == nil {
		t.Fatal("import removed a word that has progress")
	}
	if got := headwords(t, store); len(got) != 2 {
		t.Fatalf("got %v", got)
	}
}

func TestWordsOfferClipsOnlyOnceTheTrackIsUploaded(t *testing.T) {
	ctx := context.Background()
	store := book.NewStore(postgrestest.New(t))
	file := booktest.File("alpha")
	file.Sections[0].Words[0].Examples[0].Audio = &book.Clip{Start: 1, End: 2}
	if err := store.Import(ctx, file); err != nil {
		t.Fatal(err)
	}
	word := func() book.Word {
		t.Helper()
		sections, err := store.Sections(ctx)
		if err != nil {
			t.Fatal(err)
		}
		words, err := store.Words(ctx, sections[0].WordIDs)
		if err != nil {
			t.Fatal(err)
		}
		return words[0]
	}
	if got := word(); got.Audio != nil || got.Examples[0].Audio != nil {
		t.Fatalf("clips offered without a track: %+v", got)
	}
	if err := store.SaveAudio(ctx, 1, []byte("ID3 content")); err != nil {
		t.Fatal(err)
	}
	if got := word(); got.Audio == nil || got.Examples[0].Audio == nil {
		t.Fatalf("clips missing after upload: %+v", got)
	}
}

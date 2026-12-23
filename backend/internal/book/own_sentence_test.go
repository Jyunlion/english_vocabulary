package book_test

import (
	"context"
	"slices"
	"strings"
	"testing"

	"github.com/Jyunlion/english_vocabulary/backend/internal/book"
	"github.com/Jyunlion/english_vocabulary/backend/internal/book/booktest"
	"github.com/Jyunlion/english_vocabulary/backend/internal/postgres/postgrestest"
)

func TestWordsCarrySentencesFromOwnArticles(t *testing.T) {
	ctx := context.Background()
	store := book.NewStore(postgrestest.New(t))
	if err := store.Import(ctx, booktest.File("lantern", "found", "river")); err != nil {
		t.Fatal(err)
	}
	endless := strings.Repeat("and then ", 40) + "a river."
	for _, article := range []book.Article{
		{Title: "First", Text: "Every lantern in the old house went out before midnight."},
		{Title: "Second", Text: "She found two lanterns beside the gate and lit them both. Another lantern was broken."},
		{Title: "Third", Text: "He left the last lantern burning for the travellers all night.\n" + endless},
	} {
		if _, err := store.AddArticle(ctx, article); err != nil {
			t.Fatal(err)
		}
	}
	words, err := store.Words(ctx, []int64{1, 2, 3})
	if err != nil {
		t.Fatal(err)
	}
	want := []string{
		"He left the last lantern burning for the travellers all night.",
		"She found two lanterns beside the gate and lit them both.",
	}
	var got []string
	for _, sentence := range words[0].OwnSentences {
		got = append(got, sentence.Text)
	}
	if !slices.Equal(got, want) || !slices.Equal(words[0].OwnSentences[1].Focus, []string{"lanterns"}) {
		t.Fatalf("got %+v", words[0].OwnSentences)
	}
	for _, word := range words[1:] {
		if word.OwnSentences == nil || len(word.OwnSentences) != 0 {
			t.Fatalf("%s: got %+v", word.Headword, word.OwnSentences)
		}
	}
}

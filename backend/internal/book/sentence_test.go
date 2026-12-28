package book_test

import (
	"context"
	"strings"
	"testing"

	"github.com/Jyunlion/english_vocabulary/backend/internal/book"
	"github.com/Jyunlion/english_vocabulary/backend/internal/postgres/postgrestest"
)

const sentenceFile = `{
	"sections":[{"part":1,"group":"試","affix":"test-","words":[
		{"headword":"alpha","page":1,"track":1,"pronunciations":["a"],"senses":[{"partOfSpeech":"名","meaning":"甲"}],"examples":[{"text":"An alpha.","translation":"甲。","focus":["alpha"],"senses":{"an":"一個"}}]},
		{"headword":"beta","page":1,"track":1,"pronunciations":["b"],"senses":[{"partOfSpeech":"名","meaning":"乙"}],"examples":[{"text":"A beta.","translation":"乙。","focus":["beta"]}]}]}],
	"sentences":[{"headword":"alpha","text":"Two alphas met.","translation":"兩個甲見面。","focus":["alphas"],"senses":{"met":"見面"}}]}`

func TestNewSentencesComeWithTheirWords(t *testing.T) {
	ctx := context.Background()
	store := book.NewStore(postgrestest.New(t))
	for range 2 {
		file, err := book.Parse(strings.NewReader(sentenceFile))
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
	if err != nil || len(words) != 2 {
		t.Fatalf("got %+v, %v", words, err)
	}
	if got := words[0].NewSentence; got == nil || got.Text != "Two alphas met." || got.Focus[0] != "alphas" {
		t.Errorf("got %+v", got)
	}
	if words[0].NewSentence.Senses["met"] != "見面" || words[0].Examples[0].Senses["an"] != "一個" {
		t.Errorf("got senses %+v and %+v", words[0].NewSentence, words[0].Examples[0])
	}
	if words[1].NewSentence != nil {
		t.Errorf("got %+v, want none", words[1].NewSentence)
	}
}

func TestInvalidSentencesAreRejected(t *testing.T) {
	for _, sentences := range []string{
		`{"headword":"alpha","text":"No match.","translation":"沒有。","focus":["alpha"]}`,
		`{"headword":"alpha","text":"An alpha.","translation":"甲。","focus":[]}`,
		`{"headword":"alpha","text":"An alpha.","translation":"","focus":["alpha"]}`,
		`{"headword":"alpha","text":"An alpha.","translation":"甲。","focus":["alpha"],"senses":{"two":"二"}}`,
		`{"headword":"a","text":"a","translation":"甲","focus":["a"]},{"headword":"a","text":"a","translation":"甲","focus":["a"]}`,
	} {
		if _, err := book.Parse(strings.NewReader(`{"sentences":[` + sentences + `]}`)); err == nil {
			t.Errorf("accepted %s", sentences)
		}
	}
}

package book_test

import (
	"context"
	"strings"
	"testing"

	"github.com/Jyunlion/english_vocabulary/backend/internal/book"
	"github.com/Jyunlion/english_vocabulary/backend/internal/postgres/postgrestest"
)

const alphaPattern = `{"headword":"alpha","phrase":"alpha with","meaning":"和甲一起","text":"We alpha with friends.","translation":"我們和朋友一起甲。","focus":["with"],"wrong":["at","of","from"],"again":{"text":"They alpha with dogs.","translation":"他們和狗一起甲。","focus":["with"]}}`

func TestPatternsComeWithTheirWordsAndOutliveOtherImports(t *testing.T) {
	ctx := context.Background()
	store := book.NewStore(postgrestest.New(t))
	for _, content := range []string{`{"patterns":[` + alphaPattern + `]}`, `{"patterns":[` + alphaPattern + `]}`, sentenceFile} {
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
	if err != nil || len(words) != 2 {
		t.Fatalf("got %+v, %v", words, err)
	}
	if got := words[0].Pattern; got == nil || got.Phrase != "alpha with" || got.Meaning != "和甲一起" || got.Focus[0] != "with" || len(got.Wrong) != 3 || got.Again == nil || got.Again.Text != "They alpha with dogs." {
		t.Errorf("got %+v", got)
	}
	if words[1].Pattern != nil {
		t.Errorf("got %+v, want none", words[1].Pattern)
	}
}

func TestInvalidPatternsAreRejected(t *testing.T) {
	for name, patterns := range map[string]string{
		"no meaning":              strings.Replace(alphaPattern, "和甲一起", "", 1),
		"no translation":          strings.Replace(alphaPattern, "我們和朋友一起甲。", "", 1),
		"answer not in text":      strings.Replace(alphaPattern, "We alpha with friends.", "We alpha friends.", 1),
		"answer not in phrase":    strings.Replace(alphaPattern, "alpha with", "alpha within", 1),
		"another second answer":   strings.Replace(alphaPattern, "They alpha with dogs.\",\"translation\":\"他們和狗一起甲。\",\"focus\":[\"with\"]", "They alpha at home.\",\"translation\":\"他們在家甲。\",\"focus\":[\"at\"]", 1),
		"two wrong options":       strings.Replace(alphaPattern, `,"from"`, "", 1),
		"repeated wrong option":   strings.Replace(alphaPattern, `"from"`, `"of"`, 1),
		"answer among the wrong":  strings.Replace(alphaPattern, `"from"`, `"with"`, 1),
		"empty wrong option":      strings.Replace(alphaPattern, `"from"`, `""`, 1),
		"two for the same word":   alphaPattern + "," + alphaPattern,
		"headword without a name": strings.Replace(alphaPattern, `"alpha"`, `""`, 1),
	} {
		if _, err := book.Parse(strings.NewReader(`{"patterns":[` + patterns + `]}`)); err == nil {
			t.Errorf("accepted %s", name)
		}
	}
}

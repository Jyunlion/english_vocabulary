package book_test

import (
	"context"
	"strings"
	"testing"

	"github.com/Jyunlion/english_vocabulary/backend/internal/book"
	"github.com/Jyunlion/english_vocabulary/backend/internal/postgres/postgrestest"
)

const alphaForm = `{"headword":"alpha","text":"We walk alphaly home.","translation":"我們甲地走回家。","focus":["alphaly"],"forms":[{"term":"alpha","partOfSpeech":"名","meaning":"甲"},{"term":"alphaly","partOfSpeech":"副","meaning":"甲地"},{"term":"alphaic","partOfSpeech":"形","meaning":"甲的"},{"term":"alphaize","partOfSpeech":"動","meaning":"變甲"}],"reason":"修飾動詞。","again":{"text":"An alphaic day.","translation":"甲的一天。","focus":["alphaic"],"reason":"修飾名詞。"}}`

func TestWordFormsComeWithTheirWordsAndOutliveOtherImports(t *testing.T) {
	ctx := context.Background()
	store := book.NewStore(postgrestest.New(t))
	for _, content := range []string{`{"wordForms":[` + alphaForm + `]}`, `{"wordForms":[` + alphaForm + `]}`, sentenceFile} {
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
	if got := words[0].WordForm; got == nil || got.Focus[0] != "alphaly" || len(got.Forms) != 4 || got.Forms[1].PartOfSpeech != "副" || got.Again == nil || got.Again.Focus[0] != "alphaic" {
		t.Errorf("got %+v", got)
	}
	if words[1].WordForm != nil {
		t.Errorf("got %+v, want none", words[1].WordForm)
	}
}

func TestInvalidWordFormsAreRejected(t *testing.T) {
	for name, wordForms := range map[string]string{
		"no translation":            strings.Replace(alphaForm, "我們甲地走回家。", "", 1),
		"no reason":                 strings.Replace(alphaForm, "修飾動詞。", "", 1),
		"no reason the second time": strings.Replace(alphaForm, "修飾名詞。", "", 1),
		"second answer not a form":  strings.Replace(alphaForm, `"focus":["alphaic"]`, `"focus":["day"]`, 1),
		"answer not in text":        strings.Replace(alphaForm, "We walk alphaly home.", "We walk home.", 1),
		"answer not a form":         strings.Replace(alphaForm, `{"term":"alphaly"`, `{"term":"alphas"`, 1),
		"repeated form":             strings.Replace(alphaForm, `"term":"alphaic"`, `"term":"alphaize"`, 1),
		"form without a meaning":    strings.Replace(alphaForm, "變甲", "", 1),
		"three forms":               strings.Replace(alphaForm, `,{"term":"alphaize","partOfSpeech":"動","meaning":"變甲"}`, "", 1),
		"two for the same word":     alphaForm + "," + alphaForm,
		"headword without a name":   strings.Replace(alphaForm, `"headword":"alpha"`, `"headword":""`, 1),
	} {
		if _, err := book.Parse(strings.NewReader(`{"wordForms":[` + wordForms + `]}`)); err == nil {
			t.Errorf("accepted %s", name)
		}
	}
}

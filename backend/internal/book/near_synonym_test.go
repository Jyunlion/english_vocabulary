package book_test

import (
	"context"
	"strings"
	"testing"

	"github.com/Jyunlion/english_vocabulary/backend/internal/book"
	"github.com/Jyunlion/english_vocabulary/backend/internal/postgres/postgrestest"
)

const (
	alphaUse  = `{"headword":"alpha","difference":"用在第一個","text":"The alpha came first.","translation":"甲先來。","focus":["alpha"],"again":{"text":"An alpha is next.","translation":"再來是甲。","focus":["alpha"]}}`
	betaUse   = `{"headword":"beta","difference":"用在第二個","text":"The beta came next.","translation":"乙接著來。","focus":["beta"]}`
	gammaUse  = `{"headword":"gamma","difference":"用在第三個","text":"The gamma came last.","translation":"丙最後來。","focus":["gamma"]}`
	nearGroup = `{"words":[` + alphaUse + `,` + betaUse + `,` + gammaUse + `]}`
)

func TestNearSynonymsComeWithTheirWordsAndOutliveOtherImports(t *testing.T) {
	ctx := context.Background()
	store := book.NewStore(postgrestest.New(t))
	for _, content := range []string{`{"nearSynonyms":[` + nearGroup + `]}`, `{"nearSynonyms":[` + nearGroup + `]}`, sentenceFile} {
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
	got := words[0].NearSynonym
	if got == nil || got.Difference != "用在第一個" || got.Text != "The alpha came first." || got.Focus[0] != "alpha" || got.Again == nil || got.Again.Text != "An alpha is next." || len(got.Others) != 2 {
		t.Fatalf("got %+v", got)
	}
	if want := (book.OtherNearSynonym{Headword: "beta", Meaning: "乙", Difference: "用在第二個"}); got.Others[0] != want {
		t.Errorf("got %+v, want %+v", got.Others[0], want)
	}
	if want := (book.OtherNearSynonym{Headword: "gamma", Difference: "用在第三個"}); got.Others[1] != want {
		t.Errorf("got %+v, want %+v", got.Others[1], want)
	}
}

func TestAGroupWithoutSentencesIsExplainedButNotAsked(t *testing.T) {
	ctx := context.Background()
	store := book.NewStore(postgrestest.New(t))
	const same = `{"words":[{"headword":"alpha","difference":"比較常見"},{"headword":"beta","difference":"多半寫在書裡"}]}`
	for _, content := range []string{`{"nearSynonyms":[` + same + `]}`, sentenceFile} {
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
	if got := words[0].NearSynonym; got == nil || got.Text != "" || got.Difference != "比較常見" || len(got.Others) != 1 {
		t.Fatalf("got %+v", got)
	}
	if ids, err := store.NearSynonymsAmong(ctx, sections[0].WordIDs, 10); err != nil || len(ids) != 0 {
		t.Fatalf("got %v to practice, %v", ids, err)
	}
}

func TestAWordOutsideEveryGroupHasNoNearSynonym(t *testing.T) {
	ctx := context.Background()
	store := book.NewStore(postgrestest.New(t))
	file, err := book.Parse(strings.NewReader(sentenceFile))
	if err != nil {
		t.Fatal(err)
	}
	if err := store.Import(ctx, file); err != nil {
		t.Fatal(err)
	}
	sections, err := store.Sections(ctx)
	if err != nil {
		t.Fatal(err)
	}
	words, err := store.Words(ctx, sections[0].WordIDs)
	if err != nil || words[0].NearSynonym != nil {
		t.Fatalf("got %+v, %v", words, err)
	}
}

func TestInvalidNearSynonymsAreRejected(t *testing.T) {
	for name, groups := range map[string]string{
		"a group of one":           `{"words":[` + alphaUse + `]}`,
		"a group of five":          `{"words":[` + strings.Repeat(alphaUse+",", 4) + betaUse + `]}`,
		"sentences for some":       `{"words":[` + alphaUse + `,{"headword":"beta","difference":"用在第二個"}]}`,
		"a translation alone":      `{"words":[{"headword":"alpha","difference":"一","translation":"甲"},{"headword":"beta","difference":"二","translation":"乙"}]}`,
		"no difference":            strings.Replace(nearGroup, "用在第一個", "", 1),
		"no translation":           strings.Replace(nearGroup, "甲先來。", "", 1),
		"answer not in text":       strings.Replace(nearGroup, "The alpha came", "The one came", 1),
		"another form as answer":   strings.NewReplacer("The alpha", "The alphas", `["alpha"]`, `["alphas"]`).Replace(nearGroup),
		"answer not in the second": strings.Replace(nearGroup, "An alpha", "This one", 1),
		"no headword":              strings.Replace(nearGroup, `"headword":"alpha"`, `"headword":""`, 1),
		"the same word twice":      `{"words":[` + alphaUse + `,` + alphaUse + `]}`,
		"a word in several groups": nearGroup + `,{"words":[` + alphaUse + `,` + strings.ReplaceAll(betaUse, "beta", "delta") + `]}`,
	} {
		if _, err := book.Parse(strings.NewReader(`{"nearSynonyms":[` + groups + `]}`)); err == nil {
			t.Errorf("accepted %s", name)
		}
	}
}

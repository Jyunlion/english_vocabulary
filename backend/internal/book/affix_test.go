package book_test

import (
	"context"
	"strings"
	"testing"

	"github.com/Jyunlion/english_vocabulary/backend/internal/book"
	"github.com/Jyunlion/english_vocabulary/backend/internal/book/booktest"
	"github.com/Jyunlion/english_vocabulary/backend/internal/postgres/postgrestest"
)

const affixFile = `{"affixes":[
	{"affix":"test-","variants":["tes-"],"meaning":"for tests","sample":{"headword":"testbed","senses":[{"partOfSpeech":"名","meaning":"試驗台"}],
		"parts":[{"form":"test","meaning":"try","kind":"prefix"},{"form":"bed","meaning":"bed","kind":"root"}]}},
	{"affix":"lum","variants":[],"meaning":"light","sample":{"headword":"lumen","senses":[{"partOfSpeech":"名","meaning":"流明"}],"parts":[]}}
]}`

func TestAffixesKeepTheirOrderAndLinkToASection(t *testing.T) {
	ctx := context.Background()
	store := book.NewStore(postgrestest.New(t))
	if err := store.Import(ctx, booktest.File("lantern")); err != nil {
		t.Fatal(err)
	}
	for range 2 {
		file, err := book.Parse(strings.NewReader(affixFile))
		if err != nil {
			t.Fatal(err)
		}
		if err := store.Import(ctx, file); err != nil {
			t.Fatal(err)
		}
	}
	affixes, err := store.Affixes(ctx)
	if err != nil || len(affixes) != 2 || affixes[0].Affix.Affix != "test-" || affixes[0].SectionID == nil || affixes[1].SectionID != nil {
		t.Fatalf("got %+v, %v", affixes, err)
	}
	if sample := affixes[0].Sample; sample.Headword != "testbed" || len(sample.Parts) != 2 {
		t.Fatalf("got %+v", sample)
	}
}

func TestInvalidAffixesAreRejected(t *testing.T) {
	for _, content := range []string{
		strings.Replace(affixFile, `"lum"`, `"test-"`, 1),
		strings.Replace(affixFile, `"kind":"root"`, `"kind":"stem"`, 1),
		strings.Replace(affixFile, `"headword":"lumen"`, `"headword":""`, 1),
	} {
		if _, err := book.Parse(strings.NewReader(content)); err == nil {
			t.Errorf("accepted %s", content)
		}
	}
}

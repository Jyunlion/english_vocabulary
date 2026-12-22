package study_test

import (
	"context"
	"reflect"
	"testing"

	"github.com/Jyunlion/english_vocabulary/backend/internal/book"
	"github.com/Jyunlion/english_vocabulary/backend/internal/book/booktest"
	"github.com/Jyunlion/english_vocabulary/backend/internal/study"
)

func TestFamiliesShareARootInAnySpellingAndShowLearnedWordsFirst(t *testing.T) {
	f := newFixture(t, 1)
	file := booktest.File("lampful", "lampless", "lumpish", "spoonful")
	section := &file.Sections[0]
	section.Part, section.Affix, section.Variants = 2, "lamp", []string{"lump"}
	for i, parts := range [][]book.Part{
		{{Form: "lamp", Meaning: "light", Kind: "root"}, {Form: "ful", Meaning: "full", Kind: "suffix"}},
		{{Form: "lamp", Meaning: "light", Kind: "root"}, {Form: "less", Meaning: "without", Kind: "suffix"}},
		{{Form: "lump", Meaning: "light", Kind: "root"}},
		{{Form: "spoon", Meaning: "spoon", Kind: "root"}, {Form: "ful", Meaning: "full", Kind: "suffix"}},
	} {
		section.Words[i].Parts = parts
	}
	if err := book.NewStore(f.pool).Import(context.Background(), file); err != nil {
		t.Fatal(err)
	}
	ids := map[string]int64{}
	for _, item := range f.queue() {
		ids[item.Word.Headword] = item.Word.ID
	}
	f.introduce(ids["lumpish"])
	f.review(ids["lumpish"], study.Recalled)
	families, err := f.service.Families(context.Background(), ids["lampful"])
	want := []study.Family{{Root: "lamp", Meaning: "light", Words: []study.FamilyMember{
		{Headword: "lumpish", Meaning: "測試", Learned: true},
		{Headword: "lampless", Meaning: "測試"},
	}}}
	if err != nil || !reflect.DeepEqual(families, want) {
		t.Fatalf("got %+v, %v", families, err)
	}
	if families, err = f.service.Families(context.Background(), ids["spoonful"]); err != nil || len(families) != 0 {
		t.Fatalf("got %+v, %v", families, err)
	}
}

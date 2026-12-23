package study_test

import (
	"context"
	"errors"
	"reflect"
	"testing"

	"github.com/Jyunlion/english_vocabulary/backend/internal/book"
	"github.com/Jyunlion/english_vocabulary/backend/internal/book/booktest"
	"github.com/Jyunlion/english_vocabulary/backend/internal/study"
)

func withoutIDs(families []study.Family) {
	for _, family := range families {
		for i := range family.Words {
			family.Words[i].ID = 0
		}
	}
}

func TestFamiliesShareARootInAnySpellingAndShowLearnedWordsFirst(t *testing.T) {
	f := newFixture(t, 1)
	file := booktest.File("lampful", "lampless", "lumpish", "spoonful")
	section := &file.Sections[0]
	section.Part, section.Affix, section.Variants, section.Meaning = 2, "lamp", []string{"lump"}, "light"
	for i, parts := range [][]book.Part{
		{{Form: "lamp", Meaning: "light", Translation: "光", Kind: "root"}, {Form: "ful", Meaning: "full", Kind: "suffix"}},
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
	related, err := f.service.RelatedWords(context.Background(), ids["lampful"])
	withoutIDs(related.Families)
	want := []study.Family{{Form: "lamp", Kind: "root", Meaning: "light", Translation: "光", Words: []study.FamilyMember{
		{Headword: "lumpish", Meaning: "測試", Learned: true},
		{Headword: "lampless", Meaning: "測試"},
	}}}
	if err != nil || !reflect.DeepEqual(related.Families, want) {
		t.Fatalf("got %+v, %v", related, err)
	}
	if related, err = f.service.RelatedWords(context.Background(), ids["spoonful"]); err != nil || len(related.Families) != 0 {
		t.Fatalf("got %+v, %v", related, err)
	}
}

func TestFamiliesKeepMeaningsApartAndIncludeThePrefixOfASection(t *testing.T) {
	f := newFixture(t, 1)
	file := booktest.File("prelamp", "prelumen", "prebolt")
	file.Sections[0].Affix, file.Sections[0].Meaning = "pre-", "before"
	for i, root := range []book.Part{
		{Form: "lum", Meaning: "light", Kind: "root"},
		{Form: "lum", Meaning: "lamp, light", Kind: "root"},
		{Form: "lum", Meaning: "heavy", Kind: "root"},
	} {
		file.Sections[0].Words[i].Parts = []book.Part{{Form: "pre", Meaning: "before", Kind: "prefix"}, root}
	}
	if err := book.NewStore(f.pool).Import(context.Background(), file); err != nil {
		t.Fatal(err)
	}
	for _, item := range f.queue() {
		if item.Word.Headword != "prelamp" {
			continue
		}
		related, err := f.service.RelatedWords(context.Background(), item.Word.ID)
		withoutIDs(related.Families)
		want := []study.Family{
			{Form: "pre", Kind: "prefix", Meaning: "before", Words: []study.FamilyMember{{Headword: "prelumen", Meaning: "測試"}, {Headword: "prebolt", Meaning: "測試"}}},
			{Form: "lum", Kind: "root", Meaning: "light", Words: []study.FamilyMember{{Headword: "prelumen", Meaning: "測試"}}},
		}
		if err != nil || !reflect.DeepEqual(related.Families, want) {
			t.Fatalf("got %+v, %v", related, err)
		}
	}
}

func TestRelatedWordsIncludeLookalikes(t *testing.T) {
	f := newFixture(t, 1)
	if err := book.NewStore(f.pool).Import(context.Background(), booktest.File("stapling", "sampling")); err != nil {
		t.Fatal(err)
	}
	for _, item := range f.queue() {
		if item.Word.Headword != "sampling" {
			continue
		}
		related, err := f.service.RelatedWords(context.Background(), item.Word.ID)
		if err != nil || len(related.Lookalikes) != 1 || related.Lookalikes[0].Headword != "stapling" {
			t.Fatalf("got %+v, %v", related, err)
		}
	}
	if _, err := f.service.RelatedWords(context.Background(), 999_999); !errors.Is(err, study.ErrNotFound) {
		t.Fatalf("got %v", err)
	}
}

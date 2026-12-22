package study_test

import (
	"context"
	"testing"

	"github.com/Jyunlion/english_vocabulary/backend/internal/book"
	"github.com/Jyunlion/english_vocabulary/backend/internal/book/booktest"
	"github.com/Jyunlion/english_vocabulary/backend/internal/study"
)

func TestAffixesLinkToTheirSectionAndShowWhetherAnyWordIsLearned(t *testing.T) {
	ctx := context.Background()
	f := newFixture(t, 1)
	unstarted := booktest.File("lantern")
	unstarted.Sections[0].Affix = "lan-"
	sample := book.AffixSample{Headword: "sample", Senses: []book.Sense{{PartOfSpeech: "名", Meaning: "樣本"}}}
	for _, affix := range []string{"test-", "lan-", "zz-"} {
		unstarted.Affixes = append(unstarted.Affixes, book.Affix{Affix: affix, Meaning: "for tests", Sample: sample})
	}
	if err := book.NewStore(f.pool).Import(ctx, unstarted); err != nil {
		t.Fatal(err)
	}
	id := f.queue()[0].Word.ID
	f.introduce(id)
	f.review(id, study.Forgot)
	f.review(id, study.Forgot)
	f.review(id, study.Recalled)
	affixes, err := f.service.Affixes(ctx)
	if err != nil || len(affixes) != 3 {
		t.Fatalf("got %+v, %v", affixes, err)
	}
	for i, want := range []struct {
		linked, learned bool
		forgotten       int
	}{{true, true, 2}, {true, false, 0}, {false, false, 0}} {
		if got := affixes[i]; (got.SectionID != nil) != want.linked || got.Learned != want.learned || got.TimesForgotten != want.forgotten {
			t.Errorf("%s: got %+v", got.Affix.Affix, got)
		}
	}
}

package study

import (
	"slices"
	"testing"

	"github.com/Jyunlion/english_vocabulary/backend/internal/book"
)

func explainedWords() []book.Explained {
	return []book.Explained{
		{WordID: 1, Term: "rapid", PartOfSpeech: "形", Meaning: "快速的"},
		{WordID: 1, Term: "swift", PartOfSpeech: "形", Meaning: "迅速的"},
		{WordID: 2, Term: "quick", PartOfSpeech: "形", Meaning: "快的"},
		{WordID: 3, Term: "speed", PartOfSpeech: "名", Meaning: "程度"},
		{WordID: 4, Term: "round", PartOfSpeech: "形", Meaning: "圓形的"},
		{WordID: 5, Term: "circular", PartOfSpeech: "形", Meaning: "圓形的"},
		{WordID: 6, Term: "silent", PartOfSpeech: "形", Meaning: "安靜的"},
		{WordID: 7, Term: "full of", PartOfSpeech: "形", Meaning: "充滿的"},
		{WordID: 8, Term: "fragile", PartOfSpeech: "形", Meaning: "易碎的"},
		{WordID: 9, Term: "bitter", PartOfSpeech: "形", Meaning: "苦的"},
	}
}

func TestWrongChoicesDoNotShareAMeaningWithTheAnswer(t *testing.T) {
	learned := func(id int64) bool { return id == 6 || id == 9 }
	for _, seed := range []string{"2026-03-10", "2026-03-11", "2026-03-12", "2026-03-13"} {
		terms := []string{}
		meanings := map[string]bool{}
		for _, choice := range wrongChoices("Swift", seed, explainedWords(), learned) {
			terms = append(terms, choice.Term)
			meanings[choice.Meaning] = true
		}
		if len(terms) != 3 || len(meanings) != 3 || !slices.Contains(terms, "silent") || !slices.Contains(terms, "bitter") {
			t.Fatalf("got %v", terms)
		}
		for _, wrong := range []string{"rapid", "swift", "quick", "speed", "full of"} {
			if slices.Contains(terms, wrong) {
				t.Fatalf("got %v", terms)
			}
		}
	}
}

func TestThereIsNoChoiceWithoutEnoughWrongAnswers(t *testing.T) {
	if got := wrongChoices("full of", "2026-03-10", explainedWords(), func(int64) bool { return true }); got != nil {
		t.Fatalf("got %v", got)
	}
}

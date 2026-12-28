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
		for _, choice := range wrongChoices("Swift", seed, explainedWords(), learned, map[string]bool{}) {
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
	if got := wrongChoices("full of", "2026-03-10", explainedWords(), func(int64) bool { return true }, map[string]bool{}); got != nil {
		t.Fatalf("got %v", got)
	}
}

func TestWrongChoicesLookLikeTheAnswerAndAreNotUsedTwice(t *testing.T) {
	words := []book.Explained{
		{WordID: 1, Term: "vacancy", PartOfSpeech: "名", Meaning: "空缺"},
		{WordID: 2, Term: "infancy", PartOfSpeech: "名", Meaning: "嬰兒期"},
		{WordID: 3, Term: "piano", PartOfSpeech: "名", Meaning: "鋼琴"},
		{WordID: 4, Term: "river", PartOfSpeech: "名", Meaning: "河流"},
		{WordID: 5, Term: "fancy", PartOfSpeech: "名", Meaning: "想像"},
		{WordID: 6, Term: "occupancy", PartOfSpeech: "名", Meaning: "占用"},
		{WordID: 7, Term: "window", PartOfSpeech: "名", Meaning: "窗戶"},
	}
	used := map[string]bool{}
	learned := func(id int64) bool { return id != 6 }
	termsOf := func(choices []Choice) []string {
		terms := []string{}
		for _, choice := range choices {
			terms = append(terms, choice.Term)
		}
		return terms
	}
	first := termsOf(wrongChoices("vacancy", "2026-03-10", words, learned, used))
	if len(first) != 3 || !slices.Contains(first, "infancy") || !slices.Contains(first, "fancy") {
		t.Fatalf("got %v", first)
	}
	next := termsOf(wrongChoices("vacancy", "2026-03-10", words, learned, used))
	for _, term := range next {
		if slices.Contains(first, term) {
			t.Fatalf("%s is shown again in %v after %v", term, next, first)
		}
	}
	if len(next) != 3 {
		t.Fatalf("got %v", next)
	}
	if again := wrongChoices("vacancy", "2026-03-10", words, learned, used); len(again) != 3 {
		t.Fatalf("got %v", again)
	}
}

func TestWrongChoicesDoNotRepeatEachOther(t *testing.T) {
	words := []book.Explained{
		{WordID: 1, Term: "analyze", PartOfSpeech: "動", Meaning: "分析"},
		{WordID: 2, Term: "paralyze", PartOfSpeech: "動", Meaning: "癱瘓，使動彈不得"},
		{WordID: 3, Term: "immobilize", PartOfSpeech: "動", Meaning: "使不能動彈"},
		{WordID: 4, Term: "precede", PartOfSpeech: "動", Meaning: "早於，先於"},
		{WordID: 5, Term: "borrow", PartOfSpeech: "動", Meaning: "借"},
	}
	for _, seed := range []string{"2026-03-10", "2026-03-11", "2026-03-12", "2026-03-13"} {
		terms := []string{}
		for _, choice := range wrongChoices("analyze", seed, words, func(int64) bool { return true }, map[string]bool{}) {
			terms = append(terms, choice.Term)
		}
		if len(terms) != 3 || slices.Contains(terms, "paralyze") && slices.Contains(terms, "immobilize") {
			t.Fatalf("got %v", terms)
		}
	}
}

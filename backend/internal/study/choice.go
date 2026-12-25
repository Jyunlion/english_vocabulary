package study

import (
	"cmp"
	"hash/fnv"
	"slices"
	"strings"
	"unicode"

	"github.com/Jyunlion/english_vocabulary/backend/internal/book"
)

const (
	wrongChoiceCount    = 3
	mostAlikeChoices    = 2
	alikeStart          = 3
	alikeEnd            = 4
	mostSharedLetters   = 1
	commonMeaningLetter = "的地得不有使被人在於或和與是了上下一以為"
)

type Choice struct {
	Term    string `json:"term"`
	Meaning string `json:"meaning"`
}

type candidate struct {
	book.Explained
	isUsed     bool
	isFamiliar bool
	order      uint32
}

func wrongChoices(term, seed string, all []book.Explained, isLearned func(wordID int64) bool, used map[string]bool) []Choice {
	related := map[int64]bool{}
	partOfSpeech := ""
	for _, explained := range all {
		if strings.EqualFold(explained.Term, term) {
			related[explained.WordID] = true
			partOfSpeech = explained.PartOfSpeech
		}
	}
	excluded := map[string]bool{}
	meaning := map[rune]bool{}
	for _, explained := range all {
		if related[explained.WordID] {
			excluded[strings.ToLower(explained.Term)] = true
			for _, letter := range meaningLetters(explained.Meaning) {
				meaning[letter] = true
			}
		}
	}
	isPhrase := strings.Contains(term, " ")
	candidates := []candidate{}
	for _, explained := range all {
		if explained.PartOfSpeech != partOfSpeech || excluded[strings.ToLower(explained.Term)] || strings.Contains(explained.Term, " ") != isPhrase {
			continue
		}
		if slices.ContainsFunc(meaningLetters(explained.Meaning), func(letter rune) bool { return meaning[letter] }) {
			continue
		}
		candidates = append(candidates, candidate{Explained: explained, isUsed: used[strings.ToLower(explained.Term)], isFamiliar: isLearned(explained.WordID), order: orderOf(seed, term, explained.Term)})
	}
	slices.SortFunc(candidates, func(a, b candidate) int {
		return cmp.Or(falseFirst(a.isUsed, b.isUsed), falseFirst(!a.isFamiliar, !b.isFamiliar), cmp.Compare(a.order, b.order), cmp.Compare(a.WordID, b.WordID))
	})
	alike := []candidate{}
	for _, wrong := range candidates {
		if len(alike) < mostAlikeChoices && !wrong.isUsed && wrong.isFamiliar && looksAlike(wrong.Term, term) && !isRepeated(alike, wrong) {
			alike = append(alike, wrong)
		}
	}
	chosen := alike
	for _, wrong := range candidates {
		if len(chosen) < wrongChoiceCount && !isRepeated(chosen, wrong) {
			chosen = append(chosen, wrong)
		}
	}
	if len(chosen) < wrongChoiceCount {
		return nil
	}
	choices := []Choice{}
	for _, wrong := range chosen {
		used[strings.ToLower(wrong.Term)] = true
		choices = append(choices, Choice{Term: wrong.Term, Meaning: wrong.Meaning})
	}
	return choices
}

func falseFirst(a, b bool) int {
	if a == b {
		return 0
	}
	if a {
		return 1
	}
	return -1
}

func isRepeated(chosen []candidate, wrong candidate) bool {
	return slices.ContainsFunc(chosen, func(other candidate) bool {
		return strings.EqualFold(other.Term, wrong.Term) || other.Meaning == wrong.Meaning || sharedLetters(other.Meaning, wrong.Meaning) > mostSharedLetters
	})
}

func sharedLetters(a, b string) int {
	shared := map[rune]bool{}
	others := meaningLetters(b)
	for _, letter := range meaningLetters(a) {
		if slices.Contains(others, letter) {
			shared[letter] = true
		}
	}
	return len(shared)
}

func looksAlike(a, b string) bool {
	a, b = strings.ToLower(a), strings.ToLower(b)
	if len(a) < alikeEnd || len(b) < alikeEnd {
		return false
	}
	return a[:alikeStart] == b[:alikeStart] || a[len(a)-alikeEnd:] == b[len(b)-alikeEnd:]
}

func meaningLetters(meaning string) []rune {
	letters := []rune{}
	for _, letter := range meaning {
		if unicode.Is(unicode.Han, letter) && !strings.ContainsRune(commonMeaningLetter, letter) {
			letters = append(letters, letter)
		}
	}
	return letters
}

func orderOf(parts ...string) uint32 {
	hash := fnv.New32a()
	_, _ = hash.Write([]byte(strings.Join(parts, "\n")))
	return hash.Sum32()
}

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
	commonMeaningLetter = "的地得不有使被人在於或和與是了上下一以為"
)

type Choice struct {
	Term    string `json:"term"`
	Meaning string `json:"meaning"`
}

type candidate struct {
	book.Explained
	isFamiliar bool
	order      uint32
}

func wrongChoices(term, seed string, all []book.Explained, isLearned func(wordID int64) bool) []Choice {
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
		candidates = append(candidates, candidate{Explained: explained, isFamiliar: isLearned(explained.WordID), order: orderOf(seed, term, explained.Term)})
	}
	slices.SortFunc(candidates, func(a, b candidate) int {
		if a.isFamiliar != b.isFamiliar {
			if a.isFamiliar {
				return -1
			}
			return 1
		}
		return cmp.Or(cmp.Compare(a.order, b.order), cmp.Compare(a.WordID, b.WordID))
	})
	choices := []Choice{}
	for _, wrong := range candidates {
		isRepeated := slices.ContainsFunc(choices, func(chosen Choice) bool {
			return strings.EqualFold(chosen.Term, wrong.Term) || chosen.Meaning == wrong.Meaning
		})
		if isRepeated {
			continue
		}
		choices = append(choices, Choice{Term: wrong.Term, Meaning: wrong.Meaning})
		if len(choices) == wrongChoiceCount {
			return choices
		}
	}
	return nil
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

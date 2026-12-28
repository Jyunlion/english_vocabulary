package study

import (
	"context"
	_ "embed"
	"encoding/json"
	"fmt"
	"slices"

	"github.com/Jyunlion/english_vocabulary/backend/internal/book"
	"github.com/Jyunlion/english_vocabulary/backend/internal/concurrent"
)

const (
	beyondTermPrefix    = "beyond:"
	beyondWordsPerRound = 10
)

//go:embed beyond_words.json
var beyondWordsFile []byte

type BeyondWord struct {
	ID           int         `json:"id"`
	Headword     string      `json:"headword"`
	PartOfSpeech string      `json:"partOfSpeech"`
	Meaning      string      `json:"meaning"`
	Parts        []book.Part `json:"parts"`
	Origin       string      `json:"origin"`
	Text         string      `json:"text"`
	Translation  string      `json:"translation"`
	Wrong        []string    `json:"wrong"`
	Affixes      []string    `json:"affixes"`
	IsPlain      bool        `json:"isPlain,omitempty"`
}

type BeyondWords struct {
	Remembered int          `json:"remembered"`
	Waiting    int          `json:"waiting"`
	Words      []BeyondWord `json:"words"`
}

func parseBeyondWords() ([]BeyondWord, error) {
	words := []BeyondWord{}
	if err := json.Unmarshal(beyondWordsFile, &words); err != nil {
		return nil, fmt.Errorf("parse words beyond the book: %w", err)
	}
	for i := range words {
		words[i].ID = i + 1
	}
	return words, nil
}

func (s *Service) BeyondWords(ctx context.Context) (BeyondWords, error) {
	all, err := parseBeyondWords()
	if err != nil {
		return BeyondWords{}, err
	}
	var sections []SectionProgress
	var remembered map[string]RememberedTerm
	err = concurrent.Run(ctx,
		concurrent.Into(&sections, s.Sections),
		concurrent.Into(&remembered, s.store.rememberedTerms),
	)
	if err != nil {
		return BeyondWords{}, err
	}
	placeOf, isMet := map[string]int{}, map[string]bool{}
	for place, section := range sections {
		if _, isListed := placeOf[section.Affix]; !isListed {
			placeOf[section.Affix] = place
		}
		isMet[section.Affix] = isMet[section.Affix] || section.IsTaught
	}
	beyond := BeyondWords{Words: []BeyondWord{}}
	again, waiting := []BeyondWord{}, []BeyondWord{}
	for _, word := range all {
		known, isRemembered := remembered[beyondTermPrefix+word.Headword]
		if isRemembered {
			beyond.Remembered++
		}
		switch {
		case isRemembered && known.isAskedAgain(s.now()):
			again = append(again, word)
		case !isRemembered && word.isGuessable(isMet):
			waiting = append(waiting, word)
		}
	}
	slices.SortStableFunc(waiting, func(a, b BeyondWord) int { return a.lastPlace(placeOf) - b.lastPlace(placeOf) })
	if isPastHalf(sections) {
		challenging, plain := []BeyondWord{}, []BeyondWord{}
		for _, word := range waiting {
			if word.IsPlain {
				plain = append(plain, word)
			} else {
				challenging = append(challenging, word)
			}
		}
		waiting = slices.Concat(challenging, plain)
	}
	waiting = append(again, waiting...)
	beyond.Waiting = len(waiting)
	beyond.Words = append(beyond.Words, waiting[:min(len(waiting), beyondWordsPerRound)]...)
	return beyond, nil
}

func isPastHalf(sections []SectionProgress) bool {
	words, learned := 0, 0
	for _, section := range sections {
		words += section.WordCount
		learned += section.LearnedCount
	}
	return learned*2 > words
}

func (w BeyondWord) isGuessable(isMet map[string]bool) bool {
	for _, affix := range w.Affixes {
		if !isMet[affix] {
			return false
		}
	}
	return true
}

func (w BeyondWord) lastPlace(placeOf map[string]int) int {
	last := 0
	for _, affix := range w.Affixes {
		last = max(last, placeOf[affix])
	}
	return last
}

func (s *Service) RememberBeyondWord(ctx context.Context, headword string) error {
	return s.RememberTerm(ctx, beyondTermPrefix+headword)
}

func (s *Service) ForgetBeyondWord(ctx context.Context, headword string) error {
	return s.ForgetTerm(ctx, beyondTermPrefix+headword)
}

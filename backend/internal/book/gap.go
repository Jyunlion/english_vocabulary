package book

import (
	"cmp"
	"errors"
	"fmt"
	"strings"
	"unicode"
	"unicode/utf8"
)

type Gap struct {
	Paragraph   int      `json:"paragraph"`
	Answer      string   `json:"answer"`
	Distractors []string `json:"distractors"`
	Explanation string   `json:"explanation"`
}

type gapPlace struct {
	paragraph, start, end int
}

func validateGaps(gaps []Gap, paragraphs []Paragraph) error {
	var last gapPlace
	for i, gap := range gaps {
		place, err := gap.placeIn(paragraphs)
		if err != nil {
			return fmt.Errorf("gap %d: %w", i+1, err)
		}
		if cmp.Or(cmp.Compare(place.paragraph, last.paragraph), cmp.Compare(place.start, last.end)) < 0 {
			return fmt.Errorf("gap %d: gaps must follow the order of the text", i+1)
		}
		last = place
	}
	return nil
}

func (g Gap) placeIn(paragraphs []Paragraph) (gapPlace, error) {
	if isBlank(g.Explanation) {
		return gapPlace{}, errors.New("explanation is required")
	}
	if err := validateOptions(g.Answer, g.Distractors); err != nil {
		return gapPlace{}, err
	}
	if g.Paragraph < 1 || g.Paragraph > len(paragraphs) {
		return gapPlace{}, fmt.Errorf("paragraph %d is not in the reading", g.Paragraph)
	}
	starts := wholeWordStarts(paragraphs[g.Paragraph-1].Text, g.Answer)
	if len(starts) != 1 {
		return gapPlace{}, fmt.Errorf("answer %q must appear once in paragraph %d, found %d", g.Answer, g.Paragraph, len(starts))
	}
	return gapPlace{paragraph: g.Paragraph, start: starts[0], end: starts[0] + len(g.Answer)}, nil
}

func wholeWordStarts(text, phrase string) []int {
	var starts []int
	for from := 0; ; {
		found := strings.Index(text[from:], phrase)
		if found < 0 {
			return starts
		}
		start := from + found
		before, _ := utf8.DecodeLastRuneInString(text[:start])
		after, _ := utf8.DecodeRuneInString(text[start+len(phrase):])
		if !isInsideWord(before) && !isInsideWord(after) {
			starts = append(starts, start)
		}
		from = start + len(phrase)
	}
}

func isInsideWord(char rune) bool {
	return unicode.IsLetter(char) || unicode.IsDigit(char) || strings.ContainsRune("-'’", char)
}

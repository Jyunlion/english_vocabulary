package book

import (
	_ "embed"
	"slices"
	"strings"
	"unicode/utf16"
)

//go:embed prepositions.txt
var prepositionList string

type Slip struct {
	Paragraph int `json:"paragraph"`
	Span
	Word    string `json:"word"`
	Used    string `json:"used"`
	Instead string `json:"instead"`
}

type prepositionRule struct {
	right string
	wrong []string
}

var (
	prepositionRules = readPrepositionRules(prepositionList)
	afterPreposition = strings.Fields("the a an my our your his her their its this that these those me us him them it each every all some any no you one both another")
	timeWords        = strings.Fields("monday tuesday wednesday thursday friday saturday sunday january february march april may june july august september october november december noon night midnight dawn once least first last tomorrow today now years months weeks days hours minutes")
)

func readPrepositionRules(list string) map[string]prepositionRule {
	rules := map[string]prepositionRule{}
	for line := range strings.Lines(list) {
		word, rest, _ := strings.Cut(strings.TrimSpace(line), "|")
		right, wrong, _ := strings.Cut(rest, "|")
		rules[word] = prepositionRule{right: right, wrong: strings.Fields(wrong)}
	}
	return rules
}

func slipsIn(paragraphs []Paragraph) []Slip {
	var slips []Slip
	for i, paragraph := range paragraphs {
		for _, slip := range slipsInText(paragraph.Text) {
			slip.Paragraph = i + 1
			slips = append(slips, slip)
		}
	}
	return slips
}

func slipsInText(text string) []Slip {
	places := englishWord.FindAllStringIndex(text, -1)
	var slips []Slip
	for i := 0; i+1 < len(places); i++ {
		word, used := places[i], places[i+1]
		if strings.TrimSpace(text[word[1]:used[0]]) != "" {
			continue
		}
		base, rule, isKnown := prepositionRuleFor(text[word[0]:word[1]])
		preposition := strings.ToLower(text[used[0]:used[1]])
		if !isKnown || !slices.Contains(rule.wrong, preposition) || !takesObject(preposition, text[used[1]:]) {
			continue
		}
		start := utf16Length(text[:word[0]])
		slips = append(slips, Slip{
			Span:    Span{Start: start, End: start + utf16Length(text[word[0]:used[1]])},
			Word:    base,
			Used:    preposition,
			Instead: rule.right,
		})
	}
	return slips
}

func prepositionRuleFor(word string) (string, prepositionRule, bool) {
	for _, form := range lookupForms(word) {
		if rule, isKnown := prepositionRules[form]; isKnown {
			return form, rule, true
		}
	}
	return "", prepositionRule{}, false
}

func takesObject(preposition, after string) bool {
	next := strings.ToLower(englishWord.FindString(after))
	if gap := strings.TrimLeft(after, " \n"); next == "" || !strings.HasPrefix(strings.ToLower(gap), next) {
		return false
	}
	if preposition == "to" {
		return slices.Contains(afterPreposition, next)
	}
	return !slices.Contains(timeWords, next)
}

func utf16Length(text string) int {
	return len(utf16.Encode([]rune(text)))
}

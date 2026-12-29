package book

import (
	"slices"
	"strings"
)

const minBaseLength = 3

var inflections = []struct {
	ending string
	bases  []string
}{
	{"ies", []string{"y"}},
	{"ied", []string{"y"}},
	{"es", []string{"", "e"}},
	{"s", []string{""}},
	{"ed", []string{"", "e"}},
	{"ing", []string{"", "e"}},
	{"ily", []string{"y"}},
	{"ly", []string{"", "le"}},
}

func (w Word) RelatedMatch(text string) *Related {
	typed := strings.ToLower(text)
	forms := append([]string{typed}, baseForms(typed)...)
	headword := strings.ToLower(w.Headword)
	if slices.Contains(forms, headword) {
		return nil
	}
	for _, related := range w.Related {
		if slices.Contains(forms, strings.ToLower(related.Term)) {
			return &related
		}
	}
	if strings.Contains(headword, typed) {
		return nil
	}
	for _, related := range w.Related {
		if strings.Contains(" "+strings.ToLower(related.Term), " "+typed) {
			return &related
		}
	}
	if slices.ContainsFunc(w.Senses, func(sense Sense) bool { return strings.Contains(sense.Meaning, typed) }) {
		return nil
	}
	for _, related := range w.Related {
		if strings.Contains(related.Meaning, typed) {
			return &related
		}
	}
	return nil
}

func baseForms(word string) []string {
	forms := []string{}
	for _, inflection := range inflections {
		stem, found := strings.CutSuffix(word, inflection.ending)
		if !found || len(stem) < minBaseLength {
			continue
		}
		for _, base := range inflection.bases {
			forms = append(forms, stem+base)
		}
		if last := len(stem) - 1; stem[last] == stem[last-1] {
			forms = append(forms, stem[:last])
		}
	}
	return forms
}

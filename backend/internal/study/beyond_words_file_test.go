package study

import (
	"slices"
	"strings"
	"testing"
)

func TestEveryWordBeyondTheBookIsAWholeQuestion(t *testing.T) {
	words, err := parseBeyondWords()
	if err != nil || len(words) == 0 {
		t.Fatalf("got %d words, %v", len(words), err)
	}
	seen := map[string]bool{}
	for _, word := range words {
		spelled := ""
		for _, part := range word.Parts {
			spelled += part.Form
			if !slices.Contains([]string{"prefix", "root", "suffix"}, part.Kind) || part.Meaning == "" {
				t.Errorf("%s: part %+v", word.Headword, part)
			}
		}
		if spelled != word.Headword {
			t.Errorf("%s: the parts spell %q", word.Headword, spelled)
		}
		if seen[word.Headword] || !slices.Contains(strings.FieldsFunc(word.Text, func(r rune) bool { return strings.ContainsRune(" .,!?’", r) }), word.Headword) {
			t.Errorf("%s: repeated, or missing from %q", word.Headword, word.Text)
		}
		seen[word.Headword] = true
		meanings := append([]string{word.Meaning}, word.Wrong...)
		slices.Sort(meanings)
		if len(slices.Compact(meanings)) != 4 || slices.Contains(meanings, "") {
			t.Errorf("%s: options %v", word.Headword, meanings)
		}
		if len(word.Affixes) == 0 || word.Origin == "" || word.Translation == "" || word.PartOfSpeech == "" {
			t.Errorf("%s: incomplete", word.Headword)
		}
	}
}

package study

import (
	"slices"
	"strings"
	"testing"
)

func TestEverySplitWordIsSpelledByItsParts(t *testing.T) {
	words, err := SplitWords()
	if err != nil || len(words) == 0 {
		t.Fatalf("got %d words, %v", len(words), err)
	}
	seen := map[string]bool{}
	for _, word := range words {
		spelled := ""
		for _, part := range word.Parts {
			spelled += part.Form
			if !slices.Contains([]string{"prefix", "root", "suffix"}, part.Kind) || part.Meaning == "" || (part.Kind != "suffix" && part.Translation == "") {
				t.Errorf("%s: part %+v", word.Headword, part)
			}
		}
		if spelled != word.Headword || seen[word.Headword] {
			t.Errorf("%s: the parts spell %q, or the word is repeated", word.Headword, spelled)
		}
		if !strings.HasSuffix(word.Origin, "。") {
			t.Errorf("%s: origin %q", word.Headword, word.Origin)
		}
		seen[word.Headword] = true
	}
}

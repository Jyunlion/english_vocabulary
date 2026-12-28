package study

import (
	_ "embed"
	"encoding/json"
	"fmt"

	"github.com/Jyunlion/english_vocabulary/backend/internal/book"
)

//go:embed common_words.json
var commonWordsFile []byte

type SplitWord struct {
	Headword string      `json:"headword"`
	Parts    []book.Part `json:"parts"`
	Origin   string      `json:"origin"`
}

func SplitWords() ([]SplitWord, error) {
	words := []SplitWord{}
	if err := json.Unmarshal(commonWordsFile, &words); err != nil {
		return nil, fmt.Errorf("parse common words: %w", err)
	}
	beyond, err := parseBeyondWords()
	if err != nil {
		return nil, err
	}
	for _, word := range beyond {
		words = append(words, SplitWord{Headword: word.Headword, Parts: word.Parts, Origin: word.Origin})
	}
	return words, nil
}

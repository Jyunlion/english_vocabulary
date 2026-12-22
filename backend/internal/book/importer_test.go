package book_test

import (
	"strings"
	"testing"

	"github.com/Jyunlion/english_vocabulary/backend/internal/book"
	"github.com/Jyunlion/english_vocabulary/backend/internal/book/booktest"
)

func TestParseRejectsInvalidContent(t *testing.T) {
	cases := map[string]string{
		`{"sections":[]}`:                     "no sections",
		`{"sections":[],"x":1}`:               "unknown field",
		booktest.JSON("", "root"):             "headword",
		booktest.JSON("unlockable", "middle"): "invalid part",
	}
	for input, want := range cases {
		_, err := book.Parse(strings.NewReader(input))
		if err == nil || !strings.Contains(err.Error(), want) {
			t.Errorf("want error containing %q, got %v", want, err)
		}
	}
}

func TestParseRejectsFocusOutsideExample(t *testing.T) {
	input := strings.Replace(booktest.JSON("unlockable", "root"), `"focus":["unlockable"]`, `"focus":["missing"]`, 1)
	if _, err := book.Parse(strings.NewReader(input)); err == nil {
		t.Fatal("focus missing from the example was accepted")
	}
}

func TestParseRejectsDuplicateWords(t *testing.T) {
	file := booktest.File("reusable", "reusable")
	if _, err := book.Parse(strings.NewReader(booktest.Encode(t, file))); err == nil {
		t.Fatal("duplicate word was accepted")
	}
}

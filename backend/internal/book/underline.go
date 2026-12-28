package book

import (
	"fmt"
	"unicode/utf16"
)

type Span struct {
	Start int `json:"start"`
	End   int `json:"end"`
}

func validateUnderlines(underlines []Span, text string) error {
	length, reached := len(utf16.Encode([]rune(text))), 0
	for _, span := range underlines {
		if span.Start < reached || span.End <= span.Start || span.End > length {
			return fmt.Errorf("underline from %d to %d does not fit %q", span.Start, span.End, text)
		}
		reached = span.End
	}
	return nil
}

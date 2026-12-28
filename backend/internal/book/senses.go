package book

import (
	"fmt"
	"strings"
)

type Senses map[string]string

func (s Senses) validate(text string) error {
	for word, sense := range s {
		if sense == "" || !strings.Contains(strings.ToLower(text), word) {
			return fmt.Errorf("sense %q of %q does not fit the text", sense, word)
		}
	}
	return nil
}

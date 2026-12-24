package book

import (
	"errors"
	"fmt"
	"slices"
	"strings"
)

const distractorCount = 3

type Question struct {
	Question    string   `json:"question"`
	Answer      string   `json:"answer"`
	Distractors []string `json:"distractors"`
	Paragraph   int      `json:"paragraph"`
	Explanation string   `json:"explanation"`
}

func (q Question) validate(paragraphCount int) error {
	options := append([]string{q.Answer}, q.Distractors...)
	if slices.ContainsFunc(append([]string{q.Question, q.Explanation}, options...), isBlank) {
		return errors.New("question, answer, distractors and explanation are required")
	}
	if len(q.Distractors) != distractorCount {
		return fmt.Errorf("%d distractors are required", distractorCount)
	}
	seen := map[string]bool{}
	for _, option := range options {
		option = strings.TrimSpace(option)
		if seen[option] {
			return fmt.Errorf("duplicate option %q", option)
		}
		seen[option] = true
	}
	if q.Paragraph < 1 || q.Paragraph > paragraphCount {
		return fmt.Errorf("paragraph %d is not in the reading", q.Paragraph)
	}
	return nil
}

func isBlank(text string) bool {
	return strings.TrimSpace(text) == ""
}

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
	if isBlank(q.Question) || isBlank(q.Explanation) {
		return errors.New("question and explanation are required")
	}
	if err := validateOptions(q.Answer, q.Distractors); err != nil {
		return err
	}
	if q.Paragraph < 1 || q.Paragraph > paragraphCount {
		return fmt.Errorf("paragraph %d is not in the reading", q.Paragraph)
	}
	return nil
}

func validateOptions(answer string, distractors []string) error {
	options := append([]string{answer}, distractors...)
	if slices.ContainsFunc(options, isBlank) {
		return errors.New("answer and distractors are required")
	}
	if len(distractors) != distractorCount {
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
	return nil
}

func isBlank(text string) bool {
	return strings.TrimSpace(text) == ""
}

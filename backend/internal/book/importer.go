package book

import (
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"slices"
	"strings"
)

type ImportFile struct {
	Sections     []ImportSection      `json:"sections"`
	Readings     []ImportReading      `json:"readings"`
	Affixes      []Affix              `json:"affixes"`
	Guides       []ImportGuide        `json:"guides"`
	Sentences    []ImportSentence     `json:"sentences"`
	Patterns     []ImportPattern      `json:"patterns"`
	Collocations []ImportPattern      `json:"collocations"`
	WordForms    []ImportWordForm     `json:"wordForms"`
	NearSynonyms []ImportNearSynonyms `json:"nearSynonyms"`
	MixUps       []ImportMixUp        `json:"mixUps"`
	Origins      []ImportWordText     `json:"origins"`
	UsageNotes   []ImportWordText     `json:"usageNotes"`
	Glosses      []Gloss              `json:"glosses"`
	Frequencies  []ImportFrequency    `json:"frequencies"`
}

type ImportSection struct {
	Part     int          `json:"part"`
	Group    string       `json:"group"`
	Affix    string       `json:"affix"`
	Variants []string     `json:"variants"`
	Meaning  string       `json:"meaning"`
	Words    []ImportWord `json:"words"`
}

type ImportWord struct {
	Headword string `json:"headword"`
	Page     int    `json:"page"`
	Track    int    `json:"track"`
	Detail
}

var partKinds = []string{"prefix", "root", "suffix"}
var relations = []string{"derivative", "synonym", "antonym"}

func Parse(r io.Reader) (ImportFile, error) {
	var file ImportFile
	decoder := json.NewDecoder(r)
	decoder.DisallowUnknownFields()
	if err := decoder.Decode(&file); err != nil {
		return ImportFile{}, fmt.Errorf("decode content: %w", err)
	}
	if err := file.validate(); err != nil {
		return ImportFile{}, err
	}
	return file, nil
}

func (f ImportFile) WordCount() int {
	count := 0
	for _, section := range f.Sections {
		count += len(section.Words)
	}
	return count
}

func (f ImportFile) validate() error {
	if len(f.Sections) == 0 && len(f.Readings) == 0 && len(f.Affixes) == 0 && len(f.Guides) == 0 && len(f.Sentences) == 0 && len(f.Patterns) == 0 && len(f.Collocations) == 0 && len(f.WordForms) == 0 && len(f.NearSynonyms) == 0 && len(f.MixUps) == 0 && len(f.Origins) == 0 && len(f.UsageNotes) == 0 && len(f.Glosses) == 0 && len(f.Frequencies) == 0 {
		return errors.New("content has no sections, readings, affixes, guides, sentences, patterns, collocations, word forms, near synonyms, glosses or frequencies")
	}
	var problems []error
	for _, section := range f.Sections {
		if section.Part < 1 || section.Part > 5 || section.Group == "" || section.Affix == "" || len(section.Words) == 0 {
			problems = append(problems, fmt.Errorf("section %q: part, group, affix and words are required", section.Affix))
		}
		seen := map[string]bool{}
		for _, word := range section.Words {
			if seen[word.Headword] {
				problems = append(problems, fmt.Errorf("section %q: duplicate word %q", section.Affix, word.Headword))
			}
			seen[word.Headword] = true
			if err := word.validate(); err != nil {
				problems = append(problems, fmt.Errorf("word %q: %w", word.Headword, err))
			}
		}
	}
	for _, reading := range f.Readings {
		if err := reading.validate(); err != nil {
			problems = append(problems, fmt.Errorf("reading %q: %w", reading.Title, err))
		}
	}
	seen := map[string]bool{}
	for _, affix := range f.Affixes {
		if seen[affix.Affix] {
			problems = append(problems, fmt.Errorf("duplicate affix %q", affix.Affix))
		}
		seen[affix.Affix] = true
		if err := affix.validate(); err != nil {
			problems = append(problems, fmt.Errorf("affix %q: %w", affix.Affix, err))
		}
	}
	for _, guide := range f.Guides {
		if err := guide.validate(); err != nil {
			problems = append(problems, fmt.Errorf("guide %q: %w", guide.Title, err))
		}
	}
	seenSentences := map[string]bool{}
	for _, sentence := range f.Sentences {
		if seenSentences[sentence.Headword] {
			problems = append(problems, fmt.Errorf("duplicate sentence for %q", sentence.Headword))
		}
		seenSentences[sentence.Headword] = true
		if err := sentence.validate(); err != nil {
			problems = append(problems, fmt.Errorf("sentence for %q: %w", sentence.Headword, err))
		}
	}
	problems = append(problems, patternProblems("pattern", f.Patterns)...)
	problems = append(problems, patternProblems("collocation", f.Collocations)...)
	seenWordForms := map[string]bool{}
	for _, wordForm := range f.WordForms {
		if seenWordForms[wordForm.Headword] {
			problems = append(problems, fmt.Errorf("duplicate word form for %q", wordForm.Headword))
		}
		seenWordForms[wordForm.Headword] = true
		if err := wordForm.validate(); err != nil {
			problems = append(problems, fmt.Errorf("word form for %q: %w", wordForm.Headword, err))
		}
	}
	seenNearSynonyms := map[string]bool{}
	for number, group := range f.NearSynonyms {
		for _, word := range group.Words {
			if seenNearSynonyms[word.Headword] {
				problems = append(problems, fmt.Errorf("duplicate near synonym %q", word.Headword))
			}
			seenNearSynonyms[word.Headword] = true
		}
		if err := group.validate(); err != nil {
			problems = append(problems, fmt.Errorf("near synonyms %d: %w", number+1, err))
		}
	}
	for number, mixUp := range f.MixUps {
		if err := mixUp.validate(); err != nil {
			problems = append(problems, fmt.Errorf("mix-up %d: %w", number+1, err))
		}
	}
	for number, origin := range f.Origins {
		if err := origin.validate(); err != nil {
			problems = append(problems, fmt.Errorf("word origin %d: %w", number+1, err))
		}
	}
	for number, note := range f.UsageNotes {
		if err := note.validate(); err != nil {
			problems = append(problems, fmt.Errorf("usage note %d: %w", number+1, err))
		}
	}
	seenGlosses := map[string]bool{}
	for _, gloss := range f.Glosses {
		if seenGlosses[gloss.Word] {
			problems = append(problems, fmt.Errorf("duplicate gloss for %q", gloss.Word))
		}
		seenGlosses[gloss.Word] = true
		if err := gloss.validate(); err != nil {
			problems = append(problems, fmt.Errorf("gloss for %q: %w", gloss.Word, err))
		}
	}
	seenFrequencies := map[string]bool{}
	for _, frequency := range f.Frequencies {
		if seenFrequencies[frequency.Headword] {
			problems = append(problems, fmt.Errorf("duplicate frequency for %q", frequency.Headword))
		}
		seenFrequencies[frequency.Headword] = true
		if err := frequency.validate(); err != nil {
			problems = append(problems, fmt.Errorf("frequency for %q: %w", frequency.Headword, err))
		}
	}
	return errors.Join(problems...)
}

func patternProblems(kind string, patterns []ImportPattern) []error {
	problems := []error{}
	seen := map[string]bool{}
	for _, pattern := range patterns {
		if seen[pattern.Headword] {
			problems = append(problems, fmt.Errorf("duplicate %s for %q", kind, pattern.Headword))
		}
		seen[pattern.Headword] = true
		if err := pattern.validate(); err != nil {
			problems = append(problems, fmt.Errorf("%s for %q: %w", kind, pattern.Headword, err))
		}
	}
	return problems
}

func (w ImportWord) validate() error {
	if w.Headword == "" || w.Page < 1 || w.Track < 0 || w.Track > 999 {
		return errors.New("headword, page and track are required")
	}
	if len(w.Pronunciations) == 0 || len(w.Senses) == 0 || len(w.Examples) == 0 {
		return errors.New("pronunciations, senses and examples are required")
	}
	if !w.Audio.valid() {
		return errors.New("audio clip must end after it starts")
	}
	if err := validateParts(w.Parts); err != nil {
		return err
	}
	for _, related := range w.Related {
		if related.Term == "" || !slices.Contains(relations, related.Relation) {
			return fmt.Errorf("invalid related term %q", related.Term)
		}
	}
	for _, example := range w.Examples {
		if err := validateText(example.Text, example.Translation, example.Focus); err != nil {
			return err
		}
		if err := example.Senses.validate(example.Text); err != nil {
			return err
		}
		if err := validateUnderlines(example.Underlines, example.Text); err != nil {
			return err
		}
		if !example.Audio.valid() {
			return errors.New("example audio clip must end after it starts")
		}
	}
	return nil
}

func validateParts(parts []Part) error {
	for _, part := range parts {
		if part.Form == "" || part.Meaning == "" || !slices.Contains(partKinds, part.Kind) {
			return fmt.Errorf("invalid part %q", part.Form)
		}
	}
	return nil
}

func validateText(text, translation string, focus []string) error {
	if text == "" || translation == "" {
		return errors.New("text and translation are required")
	}
	for _, term := range focus {
		if !strings.Contains(text, term) {
			return fmt.Errorf("focus %q is not in the text", term)
		}
	}
	return nil
}

func (c *Clip) valid() bool {
	return c == nil || (c.Start >= 0 && c.End > c.Start)
}

package book

import (
	"context"
	"fmt"
	"slices"
	"strings"

	"github.com/jackc/pgx/v5"
)

const (
	fewestWords = 10
	mostWords   = 30
)

type StorySentence struct {
	ReadingID            int64    `json:"readingId"`
	Title                string   `json:"title"`
	Text                 string   `json:"text"`
	Focus                []string `json:"focus"`
	ParagraphTranslation string   `json:"paragraphTranslation"`
	Page                 int      `json:"-"`
}

func (s *Store) addStorySentences(ctx context.Context, words []Word) error {
	if len(words) == 0 {
		return nil
	}
	rows, err := s.pool.Query(ctx, `SELECT id, title, page, paragraphs FROM readings WHERE is_extra ORDER BY page, id`)
	if err != nil {
		return fmt.Errorf("list stories: %w", err)
	}
	stories, err := pgx.CollectRows(rows, func(row pgx.CollectableRow) (Reading, error) {
		var story Reading
		err := row.Scan(&story.ID, &story.Title, &story.Page, &story.Paragraphs)
		return story, err
	})
	if err != nil {
		return fmt.Errorf("read stories: %w", err)
	}
	marked := markedSentences(stories)
	for i, word := range words {
		found := marked[strings.ToLower(word.Headword)]
		if len(found) == 0 {
			continue
		}
		next := max(0, slices.IndexFunc(found, func(sentence StorySentence) bool { return sentence.Page >= word.Page }))
		words[i].Story = &found[next]
		words[i].LaterStories = fromOtherReadings(found[next+1:], found[next].ReadingID)
	}
	return nil
}

func fromOtherReadings(sentences []StorySentence, readingID int64) []StorySentence {
	var others []StorySentence
	for _, sentence := range sentences {
		if sentence.ReadingID != readingID {
			others, readingID = append(others, sentence), sentence.ReadingID
		}
	}
	return others
}

func markedSentences(stories []Reading) map[string][]StorySentence {
	marked := map[string][]StorySentence{}
	for _, story := range stories {
		for _, paragraph := range story.Paragraphs {
			sentences := splitSentences(paragraph.Text)
			for _, focus := range paragraph.Focus {
				at := slices.IndexFunc(sentences, func(sentence string) bool { return containsWord(sentence, focus) })
				if at < 0 {
					continue
				}
				sentence := StorySentence{
					ReadingID:            story.ID,
					Title:                story.Title,
					Text:                 readableSentence(sentences, at),
					Focus:                []string{focus},
					ParagraphTranslation: paragraph.Translation,
					Page:                 story.Page,
				}
				for _, form := range lookupForms(focus) {
					marked[form] = append(marked[form], sentence)
				}
			}
		}
	}
	return marked
}

func readableSentence(sentences []string, at int) string {
	first, last := at, at
	fits := func(from, to int) bool {
		return from >= 0 && to < len(sentences) && wordCount(sentences[from:to+1]) <= mostWords
	}
	for wordCount(sentences[first:last+1]) < fewestWords {
		switch {
		case fits(first-1, last):
			first--
		case fits(first, last+1):
			last++
		default:
			return closeQuotes(strings.Join(sentences[first:last+1], " "))
		}
	}
	return closeQuotes(strings.Join(sentences[first:last+1], " "))
}

func wordCount(sentences []string) int {
	count := 0
	for _, sentence := range sentences {
		count += len(strings.Fields(sentence))
	}
	return count
}

func closeQuotes(text string) string {
	opening, closing := strings.Index(text, "“"), strings.Index(text, "”")
	if closing >= 0 && (opening < 0 || closing < opening) {
		text = "“" + text
	}
	if strings.LastIndex(text, "“") > strings.LastIndex(text, "”") {
		text += "”"
	}
	return text
}

func containsWord(sentence, word string) bool {
	for rest := sentence; ; {
		at := strings.Index(rest, word)
		if at < 0 {
			return false
		}
		end := at + len(word)
		if (at == 0 || !isLetter(rest[at-1])) && (end == len(rest) || !isLetter(rest[end])) {
			return true
		}
		rest = rest[end:]
	}
}

func isLetter(char byte) bool {
	return 'a' <= char && char <= 'z' || 'A' <= char && char <= 'Z'
}

func splitSentences(text string) []string {
	var sentences []string
	start := 0
	words := strings.SplitAfter(text, " ")
	length := 0
	for i, word := range words {
		length += len(word)
		if i < len(words)-1 && endsSentence(word, words[i+1]) {
			sentences = append(sentences, strings.TrimSpace(text[start:length]))
			start = length
		}
	}
	return append(sentences, strings.TrimSpace(text[start:]))
}

func endsSentence(word, next string) bool {
	word = strings.TrimRight(strings.TrimSpace(word), `"')”’`)
	if !strings.HasSuffix(word, ".") && !strings.HasSuffix(word, "!") && !strings.HasSuffix(word, "?") {
		return false
	}
	if slices.Contains([]string{"Mr.", "Mrs.", "Ms.", "Dr.", "St."}, word) {
		return false
	}
	next = strings.TrimLeft(next, `"'(“‘`)
	return next != "" && next[0] >= 'A' && next[0] <= 'Z'
}

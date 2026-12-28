package book

import (
	"context"
	"fmt"
	"slices"
	"strings"
	"sync"
	"unicode/utf8"

	"github.com/jackc/pgx/v5"

	"github.com/Jyunlion/english_vocabulary/backend/internal/concurrent"
)

const (
	fewestWords  = 10
	mostWords    = 30
	easyEnding   = "（簡單）"
	serialEnding = "（連載）"
)

type StorySentence struct {
	ReadingID            int64    `json:"readingId"`
	Title                string   `json:"title"`
	Text                 string   `json:"text"`
	Focus                []string `json:"focus"`
	Senses               Senses   `json:"senses,omitempty"`
	ParagraphText        string   `json:"paragraphText,omitempty"`
	ParagraphTranslation string   `json:"paragraphTranslation"`
	IsEpisode            bool     `json:"isEpisode,omitempty"`
	Page                 int      `json:"-"`
	Easy                 bool     `json:"-"`
}

func (s *Store) addStorySentences(ctx context.Context, words []Word) error {
	if len(words) == 0 {
		return nil
	}
	var stories *markedStories
	var finished []int64
	err := concurrent.Run(ctx,
		concurrent.Into(&stories, s.readStories),
		concurrent.Into(&finished, s.finishedEpisodes),
	)
	if err != nil {
		return err
	}
	for i := range words {
		word := &words[i]
		var found, episodes []StorySentence
		for _, sentence := range stories.sentences[strings.ToLower(word.Headword)] {
			if !sentence.IsEpisode {
				found = append(found, sentence)
			} else if slices.Contains(finished, sentence.ReadingID) {
				episodes = append(episodes, sentence)
			}
		}
		word.EpisodesRead = fromOtherReadings(episodes, 0)
		if len(found) == 0 {
			continue
		}
		next := max(0, slices.IndexFunc(found, func(sentence StorySentence) bool { return sentence.Page >= word.Page }))
		word.Story = &found[next]
		word.LaterStories = fromOtherReadings(found[next+1:], found[next].ReadingID)
		word.StoryIDs = readingIDsOf(found)
	}
	return nil
}

func (s *Store) finishedEpisodes(ctx context.Context) ([]int64, error) {
	rows, err := s.pool.Query(ctx, `SELECT id FROM readings WHERE finished_at IS NOT NULL AND right(translation, $1) = $2`, utf8.RuneCountInString(serialEnding), serialEnding)
	if err != nil {
		return nil, fmt.Errorf("list finished episodes: %w", err)
	}
	ids, err := pgx.CollectRows(rows, pgx.RowTo[int64])
	if err != nil {
		return nil, fmt.Errorf("read finished episodes: %w", err)
	}
	return ids, nil
}

type storyCache struct {
	sync.Mutex
	version string
	stories *markedStories
}

type markedStories struct {
	sentences map[string][]StorySentence
	forms     map[int64]map[string]bool
}

func (s *Store) readStories(ctx context.Context) (*markedStories, error) {
	var version string
	err := s.pool.QueryRow(ctx, `
		SELECT coalesce(md5(string_agg(md5(row(id, title, translation, page, paragraphs)::text), '' ORDER BY id)), '')
		FROM readings WHERE is_extra`).Scan(&version)
	if err != nil {
		return nil, fmt.Errorf("check for new stories: %w", err)
	}
	s.stories.Lock()
	defer s.stories.Unlock()
	if s.stories.stories != nil && s.stories.version == version {
		return s.stories.stories, nil
	}
	rows, err := s.pool.Query(ctx, `SELECT id, title, translation, page, paragraphs FROM readings WHERE is_extra ORDER BY page, id`)
	if err != nil {
		return nil, fmt.Errorf("list stories: %w", err)
	}
	stories, err := pgx.CollectRows(rows, func(row pgx.CollectableRow) (Reading, error) {
		var story Reading
		err := row.Scan(&story.ID, &story.Title, &story.Translation, &story.Page, &story.Paragraphs)
		return story, err
	})
	if err != nil {
		return nil, fmt.Errorf("read stories: %w", err)
	}
	s.stories.version, s.stories.stories = version, &markedStories{sentences: markedSentences(stories), forms: markedForms(stories)}
	return s.stories.stories, nil
}

func markedForms(stories []Reading) map[int64]map[string]bool {
	marked := map[int64]map[string]bool{}
	for _, story := range stories {
		forms := map[string]bool{}
		for _, paragraph := range story.Paragraphs {
			for _, focus := range paragraph.Focus {
				for _, form := range lookupForms(focus) {
					forms[form] = true
				}
			}
		}
		marked[story.ID] = forms
	}
	return marked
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

func readingIDsOf(sentences []StorySentence) []int64 {
	ids := make([]int64, 0, len(sentences))
	for _, sentence := range sentences {
		ids = append(ids, sentence.ReadingID)
	}
	slices.Sort(ids)
	return slices.Compact(ids)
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
					Senses:               paragraph.Senses,
					ParagraphText:        paragraph.Text,
					ParagraphTranslation: paragraph.Translation,
					IsEpisode:            strings.HasSuffix(story.Translation, serialEnding),
					Page:                 story.Page,
					Easy:                 strings.HasSuffix(story.Translation, easyEnding),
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

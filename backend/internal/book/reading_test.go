package book_test

import (
	"context"
	"encoding/json"
	"errors"
	"reflect"
	"slices"
	"strings"
	"testing"

	"github.com/Jyunlion/english_vocabulary/backend/internal/book"
	"github.com/Jyunlion/english_vocabulary/backend/internal/book/booktest"
	"github.com/Jyunlion/english_vocabulary/backend/internal/postgres/postgrestest"
)

const readingFile = `{"readings":[
	{"title":"A Later Walk","translation":"後來的散步","page":20,"paragraphs":[{"text":"We walk.","translation":"我們散步。"}]},
	{"title":"A Pen","translation":"一枝筆","page":10,"paragraphs":[{"text":"The pen is refillable.","translation":"這枝筆可以換筆芯。","focus":["refillable"]}]}
]}`

func TestReadingsAreListedByPageAndReplacedOnReimport(t *testing.T) {
	ctx := context.Background()
	store := book.NewStore(postgrestest.New(t))
	for _, content := range []string{readingFile, strings.Replace(readingFile, "一枝筆", "一枝好筆", 1)} {
		file, err := book.Parse(strings.NewReader(content))
		if err != nil {
			t.Fatal(err)
		}
		if err := store.Import(ctx, file); err != nil {
			t.Fatal(err)
		}
	}
	titles, err := store.Readings(ctx)
	if err != nil || len(titles) != 2 || titles[0].Translation != "一枝好筆" {
		t.Fatalf("got %+v, %v", titles, err)
	}
	reading, err := store.Reading(ctx, titles[0].ID)
	if err != nil || len(reading.Paragraphs) != 1 || reading.Paragraphs[0].Focus[0] != "refillable" {
		t.Fatalf("got %+v, %v", reading, err)
	}
	if _, err := store.Reading(ctx, 999); !errors.Is(err, book.ErrNotFound) {
		t.Fatalf("got %v", err)
	}
}

func TestReadingFocusMustBeInTheText(t *testing.T) {
	_, err := book.Parse(strings.NewReader(strings.Replace(readingFile, `["refillable"]`, `["missing"]`, 1)))
	if err == nil {
		t.Fatal("expected an error")
	}
}

func fileWithQuestions(t *testing.T, questions ...book.Question) string {
	t.Helper()
	content, err := json.Marshal(book.ImportFile{Readings: []book.ImportReading{{
		Title: "A Pen", Translation: "一枝筆", Page: 1, Paragraphs: []book.Paragraph{{Text: "The pen is blue.", Translation: "這枝筆是藍色的。"}}, Questions: questions,
	}}})
	if err != nil {
		t.Fatal(err)
	}
	return string(content)
}

func penQuestion() book.Question {
	return book.Question{Question: "What color is the pen?", Answer: "Blue", Distractors: []string{"Red", "Green", "Black"}, Paragraph: 1, Explanation: "文章說筆是藍色的。"}
}

func TestReadingQuestionsAreReplacedOnReimport(t *testing.T) {
	ctx := context.Background()
	store := book.NewStore(postgrestest.New(t))
	changed := penQuestion()
	changed.Question = "Which color does the pen have?"
	for _, questions := range [][]book.Question{{penQuestion(), changed}, {changed}, {}} {
		file, err := book.Parse(strings.NewReader(fileWithQuestions(t, questions...)))
		if err != nil {
			t.Fatal(err)
		}
		if err := store.Import(ctx, file); err != nil {
			t.Fatal(err)
		}
		reading, err := store.Reading(ctx, 1)
		if err != nil || reading.Questions == nil || !slices.EqualFunc(reading.Questions, questions, sameQuestion) {
			t.Fatalf("got %+v, %v", reading.Questions, err)
		}
		whole, err := store.ReadingsWithWords(ctx)
		if err != nil || len(whole) != 1 || !slices.EqualFunc(whole[0].Questions, questions, sameQuestion) {
			t.Fatalf("got %+v, %v", whole, err)
		}
	}
}

func sameQuestion(a, b book.Question) bool {
	return a.Question == b.Question && a.Answer == b.Answer && slices.Equal(a.Distractors, b.Distractors) && a.Paragraph == b.Paragraph && a.Explanation == b.Explanation
}

func TestReadingQuestionsMustBeComplete(t *testing.T) {
	for name, spoil := range map[string]func(*book.Question){
		"blank question":           func(q *book.Question) { q.Question = " " },
		"no answer":                func(q *book.Question) { q.Answer = "" },
		"no explanation":           func(q *book.Question) { q.Explanation = "" },
		"blank distractor":         func(q *book.Question) { q.Distractors[1] = "" },
		"two distractors":          func(q *book.Question) { q.Distractors = q.Distractors[:2] },
		"four distractors":         func(q *book.Question) { q.Distractors = append(q.Distractors, "White") },
		"repeated distractor":      func(q *book.Question) { q.Distractors[1] = "Red" },
		"answer among distractors": func(q *book.Question) { q.Distractors[1] = "Blue" },
		"paragraph zero":           func(q *book.Question) { q.Paragraph = 0 },
		"paragraph after the end":  func(q *book.Question) { q.Paragraph = 2 },
	} {
		t.Run(name, func(t *testing.T) {
			question := penQuestion()
			spoil(&question)
			if _, err := book.Parse(strings.NewReader(fileWithQuestions(t, question))); err == nil {
				t.Fatal("expected an error")
			}
		})
	}
}

func fileWithGaps(t *testing.T, gaps ...book.Gap) string {
	t.Helper()
	content, err := json.Marshal(book.ImportFile{Readings: []book.ImportReading{{
		Title: "Two Pens", Translation: "兩枝筆", Page: 1, Gaps: gaps, Paragraphs: []book.Paragraph{
			{Text: "The pen is on its box, and it’s blue.", Translation: "筆在盒子上，是藍色的。"},
			{Text: "I like the pen because the pen is mine.", Translation: "我喜歡這枝筆，因為是我的。"},
		},
	}}})
	if err != nil {
		t.Fatal(err)
	}
	return string(content)
}

func penGaps() []book.Gap {
	return []book.Gap{
		{Paragraph: 1, Answer: "on", Distractors: []string{"of", "to", "at"}, Explanation: "「在上面」用 on。"},
		{Paragraph: 1, Answer: "its", Distractors: []string{"it’s", "it", "itself"}, Explanation: "後面是名詞，用所有格。"},
		{Paragraph: 2, Answer: "because", Distractors: []string{"although", "unless", "so"}, Explanation: "後面說原因。"},
	}
}

func TestReadingGapsAreReplacedOnReimport(t *testing.T) {
	ctx := context.Background()
	store := book.NewStore(postgrestest.New(t))
	for _, gaps := range [][]book.Gap{penGaps(), penGaps()[1:], {}} {
		file, err := book.Parse(strings.NewReader(fileWithGaps(t, gaps...)))
		if err != nil {
			t.Fatal(err)
		}
		if err := store.Import(ctx, file); err != nil {
			t.Fatal(err)
		}
		reading, err := store.Reading(ctx, 1)
		if err != nil || !reflect.DeepEqual(reading.Gaps, gaps) {
			t.Fatalf("got %+v, %v", reading.Gaps, err)
		}
		whole, err := store.ReadingsWithWords(ctx)
		if err != nil || len(whole) != 1 || !reflect.DeepEqual(whole[0].Gaps, gaps) {
			t.Fatalf("got %+v, %v", whole, err)
		}
	}
}

func TestReadingGapsMustFitTheText(t *testing.T) {
	for name, spoil := range map[string]func([]book.Gap){
		"no explanation":           func(g []book.Gap) { g[0].Explanation = " " },
		"two distractors":          func(g []book.Gap) { g[0].Distractors = g[0].Distractors[:2] },
		"answer among distractors": func(g []book.Gap) { g[0].Distractors[0] = "on" },
		"answer not in the text":   func(g []book.Gap) { g[0].Answer = "under" },
		"answer inside a word":     func(g []book.Gap) { g[0].Answer = "bo" },
		"answer appears twice":     func(g []book.Gap) { g[2].Answer = "pen" },
		"paragraph after the end":  func(g []book.Gap) { g[2].Paragraph = 3 },
		"out of order":             func(g []book.Gap) { g[0], g[1] = g[1], g[0] },
		"overlapping":              func(g []book.Gap) { g[1].Answer = "on its box" },
	} {
		t.Run(name, func(t *testing.T) {
			gaps := penGaps()
			spoil(gaps)
			if _, err := book.Parse(strings.NewReader(fileWithGaps(t, gaps...))); err == nil {
				t.Fatal("expected an error")
			}
		})
	}
}

func TestReadingWordsFollowInflectionAndPreferPagesAlreadyReached(t *testing.T) {
	ctx := context.Background()
	store := book.NewStore(postgrestest.New(t))
	file := booktest.File("lantern", "kettle", "carry")
	later := booktest.File("lantern").Sections[0]
	later.Affix, later.Words[0].Page = "later-", 9
	file.Sections = append(file.Sections, later)
	file.Readings = []book.ImportReading{{Title: "Camp", Translation: "露營", Page: 5, Extra: true, Paragraphs: []book.Paragraph{
		{Text: "She carried Lanterns and a pot.", Translation: "她帶了燈籠和鍋子。", Focus: []string{"carried", "Lanterns", "pot"}},
	}}}
	if err := store.Import(ctx, file); err != nil {
		t.Fatal(err)
	}
	ids, err := store.ReadingWordIDs(ctx, 1)
	if err != nil {
		t.Fatal(err)
	}
	words, err := store.Words(ctx, ids)
	if err != nil || len(words) != 2 || words[0].Headword != "lantern" || words[0].Page != 1 || words[1].Headword != "carry" {
		t.Fatalf("got %+v, %v", words, err)
	}
}

func TestStoriesShowTheirLengthAndOpening(t *testing.T) {
	ctx := context.Background()
	store := book.NewStore(postgrestest.New(t))
	story := func(title, translation string) book.ImportReading {
		return book.ImportReading{Title: title, Translation: translation, Page: 1, Extra: true, Paragraphs: []book.Paragraph{
			{Text: "“Come in,” she said. It rained.", Translation: "「進來！」她說。下雨了。"},
			{Text: "He came in.", Translation: "他進來了。"},
		}}
	}
	file := book.ImportFile{Readings: []book.ImportReading{story("A", "普通"), story("B", "容易（簡單）"), story("C", "第 1 集：開始（連載）"), story("D", "通知（公告）")}}
	if err := store.Import(ctx, file); err != nil {
		t.Fatal(err)
	}
	titles, err := store.Readings(ctx)
	if err != nil {
		t.Fatal(err)
	}
	for i, opening := range []string{"「進來！」", "「進來！」", "", ""} {
		if titles[i].WordCount != 9 || titles[i].Opening != opening {
			t.Fatalf("got %+v", titles[i])
		}
	}
}

func TestReadingKeepsTheSensesOfItsWords(t *testing.T) {
	ctx := context.Background()
	store := book.NewStore(postgrestest.New(t))
	parse := func(senses string) (book.ImportFile, error) {
		return book.Parse(strings.NewReader(`{"readings":[{"title":"A Card","translation":"一張卡片","page":1,"extra":true,"paragraphs":[{"text":"It landed face down.","translation":"它面朝下落地。","senses":` + senses + `}]}]}`))
	}
	for _, senses := range []string{`{"table":"桌子"}`, `{"face":""}`} {
		if _, err := parse(senses); err == nil {
			t.Errorf("%s was accepted", senses)
		}
	}
	file, err := parse(`{"face":"面朝下"}`)
	if err != nil {
		t.Fatal(err)
	}
	if err := store.Import(ctx, file); err != nil {
		t.Fatal(err)
	}
	titles, err := store.Readings(ctx)
	if err != nil {
		t.Fatal(err)
	}
	reading, err := store.Reading(ctx, titles[0].ID)
	if err != nil || reading.Paragraphs[0].Senses["face"] != "面朝下" {
		t.Fatalf("got %+v, %v", reading, err)
	}
}

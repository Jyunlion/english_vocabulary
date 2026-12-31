package study_test

import (
	"context"
	"encoding/json"
	"errors"
	"reflect"
	"testing"
	"time"

	"github.com/google/uuid"

	"github.com/Jyunlion/english_vocabulary/backend/internal/book"
	"github.com/Jyunlion/english_vocabulary/backend/internal/study"
)

func (f *fixture) answerUse(wordID int64, clue string, isRight bool) uuid.UUID {
	f.t.Helper()
	id := uuid.New()
	if err := f.service.RecordUse(context.Background(), id, study.UseAnswer{WordID: wordID, Clue: clue, IsRight: isRight}); err != nil {
		f.t.Fatal(err)
	}
	f.now = f.now.Add(time.Second)
	return id
}

func (f *fixture) useAnswers() study.UseAnswers {
	f.t.Helper()
	answers, err := f.service.UseAnswers(context.Background())
	if err != nil {
		f.t.Fatal(err)
	}
	return answers
}

func (f *fixture) giveQuestions() {
	f.t.Helper()
	_, err := f.pool.Exec(context.Background(), `
		WITH patterns AS (INSERT INTO word_patterns SELECT headword, '{}' FROM words),
		     collocations AS (INSERT INTO word_collocations SELECT headword, '{}' FROM words),
		     forms AS (INSERT INTO word_forms SELECT headword, '{}' FROM words)
		INSERT INTO near_synonyms SELECT headword, 1, '{}' FROM words`)
	if err != nil {
		f.t.Fatal(err)
	}
}

func TestMissedUseWaitsUntilItIsRightOnALaterDay(t *testing.T) {
	f := newFixture(t, 2)
	items := f.queue()
	first, second := items[0].Word.ID, items[1].Word.ID
	f.giveQuestions()
	f.answerUse(first, "preposition", false)
	f.answerUse(first, "preposition", true)
	f.answerUse(first, "word-form", true)
	f.answerUse(second, "collocation", false)
	missed := func(want ...study.MissedUse) {
		t.Helper()
		if got := f.useAnswers().Missed; len(got) != len(want) || len(want) > 0 && !reflect.DeepEqual(got, want) {
			t.Fatalf("got %+v, want %+v", got, want)
		}
	}
	const day = "2026-03-10"
	missed(study.MissedUse{WordID: second, Clue: "collocation", On: day}, study.MissedUse{WordID: first, Clue: "preposition", On: day})
	f.now = f.now.AddDate(0, 0, 1)
	right := f.answerUse(first, "preposition", true)
	missed(study.MissedUse{WordID: second, Clue: "collocation", On: day})
	if err := f.service.UndoPractice(context.Background(), right); err != nil {
		t.Fatal(err)
	}
	missed(study.MissedUse{WordID: second, Clue: "collocation", On: day}, study.MissedUse{WordID: first, Clue: "preposition", On: day})
	if got, want := f.useAnswers().Results["preposition"], []bool{false, true}; !reflect.DeepEqual(got, want) {
		t.Fatalf("got %v, want %v", got, want)
	}
	if _, err := f.pool.Exec(context.Background(), `DELETE FROM word_patterns`); err != nil {
		t.Fatal(err)
	}
	missed(study.MissedUse{WordID: second, Clue: "collocation", On: day})
}

func TestLatestSixtyUseResultsAreListedOldestFirst(t *testing.T) {
	f := newFixture(t, 1)
	id := f.queue()[0].Word.ID
	for number := range 65 {
		f.answerUse(id, "word-form", number >= 64)
	}
	got := f.useAnswers().Results["word-form"]
	if len(got) != 60 || got[0] || !got[59] {
		t.Fatalf("got %v", got)
	}
}

func TestUseAnswerSentTwiceCountsOnceAndUnknownKindsAreRefused(t *testing.T) {
	f := newFixture(t, 1)
	answer := study.UseAnswer{WordID: f.queue()[0].Word.ID, Clue: "collocation", IsRight: true}
	id := uuid.New()
	for range 2 {
		if err := f.service.RecordUse(context.Background(), id, answer); err != nil {
			t.Fatal(err)
		}
	}
	if got := f.useAnswers().Results["collocation"]; len(got) != 1 {
		t.Fatalf("got %v", got)
	}
	if got := f.summary().ActiveDayCount; got != 1 {
		t.Fatalf("got %d active days", got)
	}
	answer.Clue = "spelling"
	if err := f.service.RecordUse(context.Background(), uuid.New(), answer); !errors.Is(err, study.ErrInvalidUse) {
		t.Fatalf("got %v", err)
	}
}

func TestBackupKeepsUseAnswers(t *testing.T) {
	source, target := newFixture(t, 1), newFixture(t, 1)
	source.answerUse(source.queue()[0].Word.ID, "near-synonym", false)
	encoded, err := json.Marshal(source.backup())
	if err != nil {
		t.Fatal(err)
	}
	var backup study.Backup
	if err := json.Unmarshal(encoded, &backup); err != nil {
		t.Fatal(err)
	}
	target.answerUse(target.queue()[0].Word.ID, "word-form", false)
	target.giveQuestions()
	for range 2 {
		if _, err := target.service.Restore(context.Background(), backup); err != nil {
			t.Fatal(err)
		}
		got := target.useAnswers()
		if len(got.Missed) != 1 || got.Missed[0].Clue != "near-synonym" || len(got.Results) != 1 {
			t.Fatalf("got %+v", got)
		}
		backup.UseAnswers = nil
	}
	backup = source.backup()
	backup.UseAnswers = append(backup.UseAnswers, backup.UseAnswers[0])
	if _, err := target.service.Restore(context.Background(), backup); !errors.Is(err, study.ErrInvalidBackup) {
		t.Fatalf("a repeated answer: got %v", err)
	}
}

func readingFixture(t *testing.T) (*fixture, int64) {
	t.Helper()
	f := newFixture(t, 1)
	f.importReading("Where is the pen?", "Where is the box?")
	return f, f.readingTitles()[0].ID
}

func (f *fixture) importReading(prompts ...string) {
	f.t.Helper()
	reading := book.ImportReading{
		Title: "A Pen", Translation: "一枝筆", Page: 1, Paragraphs: []book.Paragraph{{Text: "The pen is on the box.", Translation: "筆在盒子上。"}},
		Gaps: []book.Gap{{Paragraph: 1, Answer: "on", Distractors: []string{"of", "to", "at"}, Explanation: "在上面用 on。"}},
	}
	for _, prompt := range prompts {
		reading.Questions = append(reading.Questions, book.Question{
			Question: prompt, Answer: "Here", Distractors: []string{"There", "Outside", "Nowhere"}, Paragraph: 1, Explanation: "第一段說了。",
		})
	}
	if err := book.NewStore(f.pool).Import(context.Background(), book.ImportFile{Readings: []book.ImportReading{reading}}); err != nil {
		f.t.Fatal(err)
	}
}

func TestImportForgetsAnswersToQuestionsThatChanged(t *testing.T) {
	f, reading := readingFixture(t)
	f.answerReading(reading, "passage-gap", 1, false)
	f.answerReading(reading, "reading-question", 1, false)
	f.answerReading(reading, "reading-question", 2, false)
	missed := func(gaps, questions int) {
		t.Helper()
		if got := f.readingTitles()[0]; got.GapsMissed != gaps || got.QuestionsMissed != questions {
			t.Fatalf("got %d, %d, want %d, %d", got.GapsMissed, got.QuestionsMissed, gaps, questions)
		}
	}
	missed(1, 2)
	f.importReading("Where is the pen?", "Where is the box?")
	missed(1, 2)
	f.importReading("Where is the pen now?", "Where is the box?")
	missed(1, 1)
	f.importReading("Where is the pen now?")
	missed(1, 0)
	f.answerReading(reading, "reading-question", 2, false)
	missed(1, 0)
}

func TestUndoingARedoneReadingAnswerKeepsItMissed(t *testing.T) {
	f, reading := readingFixture(t)
	f.answerReading(reading, "passage-gap", 1, false)
	f.now = f.now.AddDate(0, 0, 3)
	redone := f.answerReading(reading, "passage-gap", 1, true)
	if got := f.readingTitles()[0].GapsMissed; got != 0 {
		t.Fatalf("got %d", got)
	}
	if err := f.service.UndoPractice(context.Background(), redone); err != nil {
		t.Fatal(err)
	}
	if got := f.readingTitles()[0]; got.GapsMissed != 1 || got.MissedOn == nil || *got.MissedOn != "2026-03-10" {
		t.Fatalf("got %+v", got)
	}
}

func TestUndoingASecondRedoKeepsTheFirst(t *testing.T) {
	f, reading := readingFixture(t)
	f.answerReading(reading, "passage-gap", 1, false)
	f.now = f.now.AddDate(0, 0, 1)
	f.answerReading(reading, "passage-gap", 1, true)
	f.now = f.now.AddDate(0, 0, 1)
	second := f.answerReading(reading, "passage-gap", 1, false)
	if got := f.readingTitles()[0].GapsMissed; got != 1 {
		t.Fatalf("got %d missed after the second redo", got)
	}
	for range 2 {
		if err := f.service.UndoPractice(context.Background(), second); err != nil {
			t.Fatal(err)
		}
		if got := f.readingTitles()[0].GapsMissed; got != 0 {
			t.Fatalf("got %d missed after undoing it", got)
		}
	}
}

func (f *fixture) readingTitles() []book.ReadingTitle {
	f.t.Helper()
	titles, err := book.NewStore(f.pool).Readings(context.Background())
	if err != nil {
		f.t.Fatal(err)
	}
	return titles
}

func (f *fixture) answerReading(readingID int64, kind string, place int, isRight bool) uuid.UUID {
	f.t.Helper()
	id := uuid.New()
	answer := study.ReadingAnswer{ReadingID: readingID, Kind: kind, Place: place, IsRight: isRight}
	if err := f.service.RecordReadingAnswer(context.Background(), id, answer); err != nil {
		f.t.Fatal(err)
	}
	f.now = f.now.Add(time.Second)
	return id
}

func TestOnlyTheFirstAnswerToAReadingCounts(t *testing.T) {
	f, reading := readingFixture(t)
	if got := f.readingTitles()[0]; got.GapCount != 1 || got.GapsRight != nil || got.QuestionsRight != nil {
		t.Fatalf("got %+v", got)
	}
	first := f.answerReading(reading, "passage-gap", 1, false)
	f.answerReading(reading, "passage-gap", 1, true)
	f.answerReading(reading, "reading-question", 1, true)
	want := map[string][]bool{"passage-gap": {false}, "reading-question": {true}}
	if got := f.useAnswers().Results; !reflect.DeepEqual(got, want) {
		t.Fatalf("got %v, want %v", got, want)
	}
	if got := f.readingTitles()[0]; got.GapsRight == nil || *got.GapsRight != 0 || got.QuestionsRight == nil || *got.QuestionsRight != 1 {
		t.Fatalf("got %+v", got)
	}
	if err := f.service.UndoPractice(context.Background(), first); err != nil {
		t.Fatal(err)
	}
	f.answerReading(reading, "passage-gap", 1, true)
	if got := f.useAnswers().Results["passage-gap"]; !reflect.DeepEqual(got, []bool{true}) {
		t.Fatalf("got %v", got)
	}
	for _, answer := range []study.ReadingAnswer{{ReadingID: reading, Kind: "spelling", Place: 1}, {ReadingID: reading, Kind: "passage-gap"}, {Kind: "passage-gap", Place: 1}} {
		if err := f.service.RecordReadingAnswer(context.Background(), uuid.New(), answer); !errors.Is(err, study.ErrInvalidUse) {
			t.Fatalf("%+v: got %v", answer, err)
		}
	}
}

func TestMissedReadingAnswerWaitsUntilItIsRightOnALaterDay(t *testing.T) {
	f, reading := readingFixture(t)
	missed := func(gaps, questions int, on string) {
		t.Helper()
		got := f.readingTitles()[0]
		if got.GapsMissed != gaps || got.QuestionsMissed != questions || (got.MissedOn == nil) != (on == "") || got.MissedOn != nil && *got.MissedOn != on {
			t.Fatalf("got %d, %d, %v, want %d, %d, %q", got.GapsMissed, got.QuestionsMissed, got.MissedOn, gaps, questions, on)
		}
	}
	missed(0, 0, "")
	f.answerReading(reading, "passage-gap", 1, false)
	f.answerReading(reading, "reading-question", 1, false)
	f.answerReading(reading, "reading-question", 2, true)
	f.answerReading(reading, "passage-gap", 1, true)
	missed(1, 1, "2026-03-10")
	f.now = f.now.AddDate(0, 0, 3)
	f.answerReading(reading, "passage-gap", 1, true)
	f.answerReading(reading, "reading-question", 1, false)
	f.answerReading(reading, "reading-question", 2, false)
	missed(0, 1, "2026-03-13")
	if got, want := f.useAnswers().Results["reading-question"], []bool{false, true}; !reflect.DeepEqual(got, want) {
		t.Fatalf("got %v, want %v", got, want)
	}
	if _, err := f.service.Restore(context.Background(), f.backup()); err != nil {
		t.Fatal(err)
	}
	missed(0, 1, "2026-03-13")
}

func TestBackupKeepsReadingAnswers(t *testing.T) {
	source, reading := readingFixture(t)
	source.answerReading(reading, "passage-gap", 1, true)
	target, other := readingFixture(t)
	target.answerReading(other, "reading-question", 1, false)
	backup := source.backup()
	for range 2 {
		if _, err := target.service.Restore(context.Background(), backup); err != nil {
			t.Fatal(err)
		}
		if got, want := target.useAnswers().Results, map[string][]bool{"passage-gap": {true}}; !reflect.DeepEqual(got, want) {
			t.Fatalf("got %v, want %v", got, want)
		}
		backup.ReadingAnswers = nil
	}
	backup = source.backup()
	backup.ReadingAnswers = append(backup.ReadingAnswers, backup.ReadingAnswers[0])
	if _, err := target.service.Restore(context.Background(), backup); !errors.Is(err, study.ErrInvalidBackup) {
		t.Fatalf("a repeated answer: got %v", err)
	}
}

func TestAnswersByEarAreScoredApart(t *testing.T) {
	f, reading := readingFixture(t)
	f.answerReading(reading, "reading-question", 1, true)
	heard := study.ReadingAnswer{ReadingID: reading, Kind: "reading-question", Place: 2, IsByEar: true}
	if err := f.service.RecordReadingAnswer(context.Background(), uuid.New(), heard); err != nil {
		t.Fatal(err)
	}
	want := map[string][]bool{"reading-question": {true}, "heard-question": {false}}
	if _, err := f.service.Restore(context.Background(), f.backup()); err != nil {
		t.Fatal(err)
	}
	if got := f.useAnswers().Results; !reflect.DeepEqual(got, want) {
		t.Fatalf("got %v, want %v", got, want)
	}
	if got := f.readingTitles()[0]; got.QuestionsMissed != 1 || got.QuestionsRight == nil || *got.QuestionsRight != 1 {
		t.Fatalf("got %+v", got)
	}
}

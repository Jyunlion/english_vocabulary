package study_test

import (
	"context"
	"encoding/json"
	"errors"
	"reflect"
	"testing"
	"time"

	"github.com/google/uuid"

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

func TestMissedUseWaitsUntilItIsRightOnALaterDay(t *testing.T) {
	f := newFixture(t, 2)
	items := f.queue()
	first, second := items[0].Word.ID, items[1].Word.ID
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
}

func TestLatestThirtyUseResultsAreListedOldestFirst(t *testing.T) {
	f := newFixture(t, 1)
	id := f.queue()[0].Word.ID
	for number := range 35 {
		f.answerUse(id, "word-form", number >= 34)
	}
	got := f.useAnswers().Results["word-form"]
	if len(got) != 30 || got[0] || !got[29] {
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
	for range 2 {
		if err := target.service.Restore(context.Background(), backup); err != nil {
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
	if err := target.service.Restore(context.Background(), backup); !errors.Is(err, study.ErrInvalidBackup) {
		t.Fatalf("a repeated answer: got %v", err)
	}
}

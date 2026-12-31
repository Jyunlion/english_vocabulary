package study_test

import (
	"context"
	"encoding/json"
	"errors"
	"slices"
	"testing"
	"time"

	"github.com/google/uuid"

	"github.com/Jyunlion/english_vocabulary/backend/internal/study"
)

func (f *fixture) submitExam(id uuid.UUID, correct int) {
	f.t.Helper()
	if err := f.service.SaveExamResult(context.Background(), id, correct, 20); err != nil {
		f.t.Fatal(err)
	}
}

func (f *fixture) examResults() []study.ListedExamResult {
	f.t.Helper()
	results, err := f.service.ExamResults(context.Background())
	if err != nil {
		f.t.Fatal(err)
	}
	return results
}

func TestExamIsSavedOnceOnItsStudyDay(t *testing.T) {
	f := newFixture(t, 1)
	id := uuid.New()
	f.now = f.now.AddDate(0, 0, 1).Add(-9 * time.Hour)
	f.submitExam(id, 15)
	f.now = f.now.AddDate(0, 0, 1)
	f.submitExam(id, 9)
	if got, want := f.examResults(), []study.ListedExamResult{{ID: id, Date: "2026-03-10", SubmittedAt: "2026-03-11T03:00:00Z", Correct: 15, Total: 20}}; !slices.Equal(got, want) {
		t.Fatalf("got %+v", got)
	}
	history, err := f.service.History(context.Background())
	if err != nil {
		t.Fatal(err)
	}
	if want := []study.StudiedDay{{Date: "2026-03-10", Practiced: 20}}; !slices.Equal(history.Days, want) {
		t.Fatalf("got %+v", history.Days)
	}
	if got := f.summary().ActiveDayCount; got != 1 {
		t.Fatalf("got %d active days", got)
	}
}

func TestLatestTenExamsAreListedNewestFirst(t *testing.T) {
	f := newFixture(t, 1)
	for correct := range 12 {
		f.submitExam(uuid.New(), correct)
		f.now = f.now.Add(10 * time.Minute)
	}
	got := []int{}
	for _, result := range f.examResults() {
		got = append(got, result.Correct)
	}
	if want := []int{11, 10, 9, 8, 7, 6, 5, 4, 3, 2}; !slices.Equal(got, want) {
		t.Fatalf("got %v", got)
	}
}

func TestImpossibleExamIsRefused(t *testing.T) {
	f := newFixture(t, 1)
	for _, score := range [][2]int{{-1, 20}, {21, 20}, {0, 0}, {1, 101}} {
		if err := f.service.SaveExamResult(context.Background(), uuid.New(), score[0], score[1]); !errors.Is(err, study.ErrInvalidExamResult) {
			t.Errorf("%v: got %v", score, err)
		}
	}
}

func TestBackupKeepsExamResults(t *testing.T) {
	source, target := newFixture(t, 1), newFixture(t, 1)
	source.submitExam(uuid.New(), 12)
	encoded, err := json.Marshal(source.backup())
	if err != nil {
		t.Fatal(err)
	}
	var backup study.Backup
	if err := json.Unmarshal(encoded, &backup); err != nil {
		t.Fatal(err)
	}
	target.submitExam(uuid.New(), 3)
	restore := func(want []study.ListedExamResult) {
		t.Helper()
		if _, err := target.service.Restore(context.Background(), backup); err != nil {
			t.Fatal(err)
		}
		if got := target.examResults(); !slices.Equal(got, want) {
			t.Fatalf("got %+v, want %+v", got, want)
		}
	}
	restore(source.examResults())
	backup.ExamResults = nil
	restore(source.examResults())
	backup.ExamResults = []study.ExamResult{}
	restore([]study.ListedExamResult{})

	backup = source.backup()
	backup.ExamResults = append(backup.ExamResults, backup.ExamResults[0])
	if _, err := target.service.Restore(context.Background(), backup); !errors.Is(err, study.ErrInvalidBackup) {
		t.Fatalf("a repeated exam: got %v", err)
	}
}

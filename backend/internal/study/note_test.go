package study_test

import (
	"context"
	"errors"
	"slices"
	"strings"
	"testing"

	"github.com/Jyunlion/english_vocabulary/backend/internal/book"
	"github.com/Jyunlion/english_vocabulary/backend/internal/study"
)

func (f *fixture) setNote(id int64, text string) {
	f.t.Helper()
	if err := f.service.SetNote(context.Background(), id, text); err != nil {
		f.t.Fatal(err)
	}
}

func TestNoteIsShownWithTheWordUntilItIsEmptied(t *testing.T) {
	f := newFixture(t, 2)
	id := f.queue()[0].Word.ID
	f.setNote(id, "  first  ")
	f.setNote(id, "second")
	if note := f.queue()[0].Word.Note; note != "second" {
		t.Fatalf("note = %q", note)
	}
	f.setNote(id, " ")
	if note := f.queue()[0].Word.Note; note != "" {
		t.Fatalf("note = %q", note)
	}
}

func TestNoteLimits(t *testing.T) {
	f := newFixture(t, 1)
	id := f.queue()[0].Word.ID
	f.setNote(id, strings.Repeat("記", 500))
	if err := f.service.SetNote(context.Background(), id, strings.Repeat("記", 501)); !errors.Is(err, study.ErrNoteTooLong) {
		t.Fatalf("got %v", err)
	}
	if err := f.service.SetNote(context.Background(), 999, "text"); !errors.Is(err, study.ErrNotFound) {
		t.Fatalf("got %v", err)
	}
}

func TestBackupKeepsNotes(t *testing.T) {
	ctx := context.Background()
	f := studied(t)
	id := f.queue()[0].Word.ID
	f.setNote(id, "mine")
	backup := f.backup()
	f.setNote(id, "later")
	if _, err := f.service.Restore(ctx, backup); err != nil {
		t.Fatal(err)
	}
	if again := f.backup(); len(again.Notes) != 1 || again.Notes[0] != backup.Notes[0] || again.Notes[0].Text != "mine" {
		t.Fatalf("got %+v", again.Notes)
	}
	backup.Notes = nil
	if _, err := f.service.Restore(ctx, backup); err != nil {
		t.Fatal(err)
	}
	if again := f.backup(); len(again.Notes) != 1 {
		t.Fatalf("got %+v", again.Notes)
	}
	backup.Notes = []study.BackupNote{{Text: ""}}
	if _, err := f.service.Restore(ctx, backup); !errors.Is(err, study.ErrInvalidBackup) {
		t.Fatalf("got %v", err)
	}
}

func TestWordsAreFoundByTheirNote(t *testing.T) {
	f := newFixture(t, 2)
	id := f.queue()[0].Word.ID
	f.setNote(id, "想到 Zebra 的腿麻")
	for _, text := range []string{"腿麻", "zebra"} {
		found, err := book.NewStore(f.pool).Search(context.Background(), text, 5)
		if err != nil || !slices.Equal(found, []int64{id}) {
			t.Fatalf("%s: got %v, %v", text, found, err)
		}
	}
}

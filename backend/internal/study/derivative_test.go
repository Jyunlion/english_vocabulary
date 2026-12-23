package study_test

import (
	"context"
	"errors"
	"reflect"
	"strings"
	"testing"

	"github.com/Jyunlion/english_vocabulary/backend/internal/book"
	"github.com/Jyunlion/english_vocabulary/backend/internal/book/booktest"
	"github.com/Jyunlion/english_vocabulary/backend/internal/study"
)

func newDerivativeFixture(t *testing.T) *fixture {
	t.Helper()
	f := newFixture(t, 4)
	file := booktest.File("word000", "word001", "word002", "word003")
	words := file.Sections[0].Words
	words[0].Related = []book.Related{derivative("wordy"), derivative("word001"), {Relation: "synonym", Term: "term"}}
	words[1].Related = []book.Related{derivative("wordless"), derivative("wordy")}
	words[2].Related = []book.Related{derivative("wording")}
	if err := book.NewStore(f.pool).Import(context.Background(), file); err != nil {
		t.Fatal(err)
	}
	return f
}

func derivative(term string) book.Related {
	return book.Related{Relation: "derivative", Term: term, PartOfSpeech: "名", Meaning: "測試"}
}

func (f *fixture) derivatives() study.Derivatives {
	f.t.Helper()
	derivatives, err := f.service.Derivatives(context.Background())
	if err != nil {
		f.t.Fatal(err)
	}
	return derivatives
}

func (f *fixture) remember(term string) {
	f.t.Helper()
	if err := f.service.RememberDerivative(context.Background(), term); err != nil {
		f.t.Fatal(err)
	}
}

func (f *fixture) learn(id int64) {
	f.t.Helper()
	f.introduce(id)
	f.review(id, study.Recalled)
}

func TestDerivativesOfLearnedWordsWaitUntilTheyAreRemembered(t *testing.T) {
	f := newDerivativeFixture(t)
	items := f.queue()
	if got := f.derivatives(); len(got.Terms) != 0 || got.Size != (book.Size{Headwords: 4, Derivatives: 3, Synonyms: 1}) {
		t.Fatalf("got %+v", got)
	}
	f.learn(items[0].Word.ID)
	f.now = f.now.AddDate(0, 0, 1)
	f.learn(items[1].Word.ID)
	got := f.derivatives()
	if !reflect.DeepEqual(got.Terms, []string{"wordless", "wordy"}) || got.Waiting != 2 || len(got.Words) != 1 {
		t.Fatalf("got %+v", got)
	}
	f.remember("wordless")
	f.remember("wordless")
	got = f.derivatives()
	if !reflect.DeepEqual(got.Terms, []string{"wordy"}) || got.Waiting != 1 || got.Remembered != 1 {
		t.Fatalf("got %+v", got)
	}
	if err := f.service.ForgetDerivative(context.Background(), "wordless"); err != nil {
		t.Fatal(err)
	}
	if got = f.derivatives(); got.Waiting != 2 || got.Remembered != 0 {
		t.Fatalf("got %+v", got)
	}
}

func TestDerivativeTermLimits(t *testing.T) {
	f := newFixture(t, 1)
	for _, term := range []string{"", strings.Repeat("a", 101)} {
		if err := f.service.RememberDerivative(context.Background(), term); !errors.Is(err, study.ErrInvalidTerm) {
			t.Fatalf("got %v", err)
		}
	}
}

func TestBackupKeepsRememberedDerivatives(t *testing.T) {
	ctx := context.Background()
	f := newDerivativeFixture(t)
	f.remember("wordy")
	backup := f.backup()
	f.remember("wording")
	if err := f.service.Restore(ctx, backup); err != nil {
		t.Fatal(err)
	}
	if got := f.derivatives(); got.Remembered != 1 {
		t.Fatalf("got %+v", got)
	}
	backup.Derivatives = nil
	if err := f.service.Restore(ctx, backup); err != nil {
		t.Fatal(err)
	}
	if got := f.derivatives(); got.Remembered != 1 {
		t.Fatalf("got %+v", got)
	}
	backup.Derivatives = []study.BackupDerivative{{Term: "wordy"}}
	if err := f.service.Restore(ctx, backup); !errors.Is(err, study.ErrInvalidBackup) {
		t.Fatalf("got %v", err)
	}
}

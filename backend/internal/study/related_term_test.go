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

func newRelatedFixture(t *testing.T) *fixture {
	t.Helper()
	f := newFixture(t, 4)
	file := booktest.File("word000", "word001", "word002", "word003")
	words := file.Sections[0].Words
	words[0].Related = []book.Related{derivative("wordy"), derivative("word001"), {Relation: "synonym", Term: "Term"}, {Relation: "synonym", Term: "unexplained"}}
	words[1].Related = []book.Related{derivative("wordless"), derivative("wordy")}
	file.Glosses = []book.Gloss{{Word: "term", Meaning: "用語"}}
	words[2].Related = []book.Related{derivative("wording")}
	if err := book.NewStore(f.pool).Import(context.Background(), file); err != nil {
		t.Fatal(err)
	}
	return f
}

func derivative(term string) book.Related {
	return book.Related{Relation: "derivative", Term: term, PartOfSpeech: "名", Meaning: "測試"}
}

func (f *fixture) relatedTerms() study.RelatedTerms {
	f.t.Helper()
	terms, err := f.service.RelatedTerms(context.Background())
	if err != nil {
		f.t.Fatal(err)
	}
	return terms
}

func (f *fixture) remember(term string) {
	f.t.Helper()
	if err := f.service.RememberTerm(context.Background(), term); err != nil {
		f.t.Fatal(err)
	}
}

func (f *fixture) learn(id int64) {
	f.t.Helper()
	f.introduce(id)
	f.review(id, study.Recalled)
}

func TestRelatedTermsOfLearnedWordsWaitUntilTheyAreRemembered(t *testing.T) {
	f := newRelatedFixture(t)
	items := f.queue()
	if got := f.relatedTerms(); len(got.Terms) != 0 || got.Size != (book.Size{Headwords: 4, Derivatives: 3, Synonyms: 2}) {
		t.Fatalf("got %+v", got)
	}
	f.learn(items[0].Word.ID)
	f.now = f.now.AddDate(0, 0, 1)
	f.learn(items[1].Word.ID)
	got := f.relatedTerms()
	if !reflect.DeepEqual(got.Terms, []string{"wordless", "wordy", "Term"}) || got.Waiting != 3 || len(got.Words) != 2 || got.Words[1].Related[2].Meaning != "用語" {
		t.Fatalf("got %+v", got)
	}
	f.remember("wordless")
	f.remember("wordless")
	got = f.relatedTerms()
	if !reflect.DeepEqual(got.Terms, []string{"wordy", "Term"}) || got.Waiting != 2 || got.Remembered != 1 {
		t.Fatalf("got %+v", got)
	}
	if err := f.service.ForgetTerm(context.Background(), "wordless"); err != nil {
		t.Fatal(err)
	}
	if got = f.relatedTerms(); got.Waiting != 3 || got.Remembered != 0 {
		t.Fatalf("got %+v", got)
	}
}

func TestRememberedTermLimits(t *testing.T) {
	f := newFixture(t, 1)
	for _, term := range []string{"", strings.Repeat("a", 101)} {
		if err := f.service.RememberTerm(context.Background(), term); !errors.Is(err, study.ErrInvalidTerm) {
			t.Fatalf("got %v", err)
		}
	}
}

func TestBackupKeepsRememberedTerms(t *testing.T) {
	ctx := context.Background()
	f := newRelatedFixture(t)
	f.remember("wordy")
	backup := f.backup()
	f.remember("wording")
	if _, err := f.service.Restore(ctx, backup); err != nil {
		t.Fatal(err)
	}
	if got := f.relatedTerms(); got.Remembered != 1 {
		t.Fatalf("got %+v", got)
	}
	backup.RememberedTerms = nil
	if _, err := f.service.Restore(ctx, backup); err != nil {
		t.Fatal(err)
	}
	if got := f.relatedTerms(); got.Remembered != 1 {
		t.Fatalf("got %+v", got)
	}
	backup.RememberedTerms = []study.RememberedTerm{{Term: "wordy"}}
	if _, err := f.service.Restore(ctx, backup); !errors.Is(err, study.ErrInvalidBackup) {
		t.Fatalf("got %v", err)
	}
}

func TestRememberedTermsAreAskedAgainLater(t *testing.T) {
	f := newRelatedFixture(t)
	f.learn(f.queue()[0].Word.ID)
	f.remember("wordy")
	f.remember("Term")
	for _, step := range []struct {
		days    int
		waiting int
	}{{29, 0}, {1, 2}, {0, 1}, {119, 1}, {1, 2}, {0, 1}, {1000, 1}} {
		f.now = f.now.AddDate(0, 0, step.days)
		if step.days == 0 {
			f.remember("wordy")
			f.remember("wordy")
		}
		if got := f.relatedTerms(); got.Waiting != step.waiting || got.Remembered != 2 {
			t.Fatalf("after %d days: got %+v", step.days, got)
		}
	}
}

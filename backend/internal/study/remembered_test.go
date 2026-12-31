package study_test

import (
	"context"
	"testing"
	"time"

	"github.com/google/uuid"

	"github.com/Jyunlion/english_vocabulary/backend/internal/study"
)

func TestUndoingAnAnswerPutsBackWhenItWasRemembered(t *testing.T) {
	ctx := context.Background()
	for name, list := range map[string]struct {
		remember, forget func(*study.Service) func(context.Context, string) error
	}{
		"saved word":  {func(s *study.Service) func(context.Context, string) error { return s.RememberSavedWord }, func(s *study.Service) func(context.Context, string) error { return s.ForgetSavedWord }},
		"derivative":  {func(s *study.Service) func(context.Context, string) error { return s.RememberTerm }, func(s *study.Service) func(context.Context, string) error { return s.ForgetTerm }},
		"affix":       {func(s *study.Service) func(context.Context, string) error { return s.RememberAffix }, func(s *study.Service) func(context.Context, string) error { return s.ForgetAffix }},
		"beyond word": {func(s *study.Service) func(context.Context, string) error { return s.RememberBeyondWord }, func(s *study.Service) func(context.Context, string) error { return s.ForgetBeyondWord }},
	} {
		t.Run(name, func(t *testing.T) {
			f := newFixture(t, 1)
			f.saveWord("slump")
			remember, forget := list.remember(f.service), list.forget(f.service)
			send := func(id uuid.UUID, change func(context.Context, string) error) {
				t.Helper()
				for range 2 {
					if err := change(study.ForAnswer(ctx, id), "slump"); err != nil {
						t.Fatal(err)
					}
				}
			}
			undo := func(id uuid.UUID) {
				t.Helper()
				for range 2 {
					if err := f.service.UndoRemembered(ctx, id); err != nil {
						t.Fatal(err)
					}
				}
			}
			expect := func(want string, when string) {
				t.Helper()
				if got := f.remembered(); got != want {
					t.Fatalf("got %q %s, want %q", got, when, want)
				}
			}
			first := uuid.New()
			send(first, remember)
			undo(first)
			expect("", "after undoing the first time")
			send(uuid.New(), remember)
			expect("2026-03-10 1", "once remembered")
			f.now = f.now.AddDate(0, 0, 31)
			for _, change := range []func(context.Context, string) error{remember, forget} {
				mistaken := uuid.New()
				send(mistaken, change)
				undo(mistaken)
				expect("2026-03-10 1", "after undoing the second answer")
			}
			replaced := uuid.New()
			send(replaced, forget)
			send(uuid.New(), remember)
			undo(replaced)
			expect("2026-04-10 1", "after undoing an answer that is no longer the last")
			early := uuid.New()
			send(early, remember)
			undo(early)
			expect("2026-04-10 1", "after undoing an answer that changed nothing")
			if err := forget(ctx, "slump"); err != nil {
				t.Fatal(err)
			}
			expect("", "after an app that sends no answer takes it back")
		})
	}
}

func (f *fixture) remembered() string {
	f.t.Helper()
	backup := f.backup()
	for _, term := range backup.RememberedTerms {
		return describeRemembered(term.RememberedAt, term.Times)
	}
	if at := backup.SavedWords[0].RememberedAt; at != nil {
		return describeRemembered(*at, backup.SavedWords[0].Times)
	}
	return ""
}

func describeRemembered(at time.Time, times int) string {
	return at.UTC().Format(time.DateOnly) + " " + string(rune('0'+times))
}

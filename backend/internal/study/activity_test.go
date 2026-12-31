package study_test

import (
	"context"
	"slices"
	"testing"

	"github.com/google/uuid"

	"github.com/Jyunlion/english_vocabulary/backend/internal/book"
	"github.com/Jyunlion/english_vocabulary/backend/internal/study"
)

func (f *fixture) practice(id uuid.UUID) {
	f.t.Helper()
	if err := f.service.RecordPractice(context.Background(), id); err != nil {
		f.t.Fatal(err)
	}
}

func TestPracticeAndReadingCountAsComing(t *testing.T) {
	f := newFixture(t, 3)
	_, reading := f.addReading()
	f.learn(f.queue()[0].Word.ID)
	f.now = f.now.AddDate(0, 0, 1)
	answer := uuid.New()
	f.practice(answer)
	f.practice(answer)
	f.practice(uuid.New())
	f.now = f.now.AddDate(0, 0, 1)
	for range 2 {
		if err := f.service.FinishReading(context.Background(), reading, nil); err != nil {
			t.Fatal(err)
		}
	}
	if got := f.summary(); got.Streak != 3 || got.ActiveDayCount != 3 || !got.Days[len(got.Days)-2].Active || len(got.Days) != 15 {
		t.Fatalf("got %+v", got)
	}
	history, err := f.service.History(context.Background())
	if err != nil {
		t.Fatal(err)
	}
	want := []study.StudiedDay{{Date: "2026-03-10", Learned: 1}, {Date: "2026-03-11", Practiced: 2}, {Date: "2026-03-12", Read: 1}}
	if !slices.Equal(history.Days, want) {
		t.Fatalf("got %+v", history.Days)
	}
}

func TestReopenedReadingDoesNotCount(t *testing.T) {
	f := newFixture(t, 1)
	ctx := context.Background()
	store, kept := f.addReading()
	mistaken, err := store.AddArticle(ctx, book.Article{Title: "Mine", Text: "Some text."})
	if err != nil {
		t.Fatal(err)
	}
	for _, id := range []int64{kept, mistaken} {
		if err := f.service.FinishReading(ctx, id, nil); err != nil {
			t.Fatal(err)
		}
	}
	for range 2 {
		if err := f.service.ReopenReading(ctx, mistaken); err != nil {
			t.Fatal(err)
		}
	}
	history, err := f.service.History(ctx)
	if err != nil {
		t.Fatal(err)
	}
	if want := []study.StudiedDay{{Date: "2026-03-10", Read: 1}}; !slices.Equal(history.Days, want) {
		t.Fatalf("got %+v", history.Days)
	}
}

func TestAReadingWhoseDayCouldNotBeKeptIsNotFinishedUntilItIsSentAgain(t *testing.T) {
	ctx := context.Background()
	f := newFixture(t, 1)
	_, id := f.addReading()
	rename := func(from, to string) {
		t.Helper()
		if _, err := f.pool.Exec(ctx, `ALTER TABLE `+from+` RENAME TO `+to); err != nil {
			t.Fatal(err)
		}
	}
	rename("activities", "unreachable")
	if err := f.service.FinishReading(ctx, id, nil); err == nil {
		t.Fatal("the day was not kept, but no error came back")
	}
	rename("unreachable", "activities")
	if err := f.service.FinishReading(ctx, id, nil); err != nil {
		t.Fatal(err)
	}
	if got := f.summary(); got.Streak != 1 {
		t.Fatalf("got a streak of %d", got.Streak)
	}
}

func TestReadingAgainOrDeletingAnArticleKeepsTheDay(t *testing.T) {
	f := newFixture(t, 1)
	ctx := context.Background()
	store, story := f.addReading()
	article, err := store.AddArticle(ctx, book.Article{Title: "Mine", Text: "Some text."})
	if err != nil {
		t.Fatal(err)
	}
	for _, id := range []int64{story, article} {
		if err := f.service.FinishReading(ctx, id, nil); err != nil {
			t.Fatal(err)
		}
		f.now = f.now.AddDate(0, 0, 1)
	}
	if err := f.service.FinishReading(ctx, story, nil); err != nil {
		t.Fatal(err)
	}
	if err := store.DeleteArticle(ctx, article); err != nil {
		t.Fatal(err)
	}
	reread, err := store.Reading(ctx, story)
	if err != nil {
		t.Fatal(err)
	}
	if got := reread.FinishedAt.Format("2006-01-02"); got != "2026-03-10" {
		t.Fatalf("the story moved to %s", got)
	}
	history, err := f.service.History(ctx)
	if err != nil {
		t.Fatal(err)
	}
	if want := []study.StudiedDay{{Date: "2026-03-10", Read: 1}, {Date: "2026-03-11", Read: 1}}; !slices.Equal(history.Days, want) {
		t.Fatalf("got %+v", history.Days)
	}
}

func TestUndonePracticeDoesNotCount(t *testing.T) {
	f := newFixture(t, 1)
	answer := uuid.New()
	f.practice(answer)
	if err := f.service.UndoPractice(context.Background(), answer); err != nil {
		t.Fatal(err)
	}
	if got := f.summary(); got.Streak != 0 || got.ActiveDayCount != 0 {
		t.Fatalf("got %+v", got)
	}
}

func TestPracticeDoesNotChangeTheExpectedPace(t *testing.T) {
	practiced, quiet := newFixture(t, 40), newFixture(t, 40)
	for _, f := range []*fixture{practiced, quiet} {
		f.learn(f.queue()[0].Word.ID)
	}
	for range 13 {
		for _, f := range []*fixture{practiced, quiet} {
			f.now = f.now.AddDate(0, 0, 1)
		}
		practiced.practice(uuid.New())
	}
	got, want := practiced.summary(), quiet.summary()
	if got.ActiveLately != want.ActiveLately || got.DaysToFinishAtPace != want.DaysToFinishAtPace {
		t.Fatalf("got %+v, want %+v", got, want)
	}
}

func TestBackupKeepsActivities(t *testing.T) {
	source, target := newFixture(t, 1), newFixture(t, 1)
	source.practice(uuid.New())
	backup := source.backup()
	if _, err := target.service.Restore(context.Background(), backup); err != nil {
		t.Fatal(err)
	}
	if got := target.summary().ActiveDayCount; got != 1 {
		t.Fatalf("got %d", got)
	}
	backup.Activities = append(backup.Activities, backup.Activities[0])
	if _, err := target.service.Restore(context.Background(), backup); err == nil {
		t.Fatal("a repeated activity was accepted")
	}
}

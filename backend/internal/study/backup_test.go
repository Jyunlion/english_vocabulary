package study_test

import (
	"context"
	"encoding/json"
	"errors"
	"reflect"
	"testing"

	"github.com/google/uuid"

	"github.com/Jyunlion/english_vocabulary/backend/internal/book"
	"github.com/Jyunlion/english_vocabulary/backend/internal/study"
)

func (f *fixture) backup() study.Backup {
	f.t.Helper()
	backup, err := f.service.Backup(context.Background())
	if err != nil {
		f.t.Fatal(err)
	}
	return backup
}

func studied(t *testing.T) *fixture {
	t.Helper()
	f := newFixture(t, 3)
	ids := f.queue()
	for _, item := range ids {
		f.introduce(item.Word.ID)
	}
	f.review(ids[0].Word.ID, study.Recalled)
	f.review(ids[1].Word.ID, study.Forgot)
	f.review(ids[1].Word.ID, study.Easy)
	f.now = f.now.AddDate(0, 0, 40)
	f.review(ids[0].Word.ID, study.Recalled)
	if err := f.service.SetNewPerDay(context.Background(), 15); err != nil {
		t.Fatal(err)
	}
	return f
}

func TestBackupRestoresIntoAnotherDatabase(t *testing.T) {
	source := studied(t)
	encoded, err := json.Marshal(source.backup())
	if err != nil {
		t.Fatal(err)
	}
	var backup study.Backup
	if err := json.Unmarshal(encoded, &backup); err != nil {
		t.Fatal(err)
	}
	target := newFixture(t, 5)
	target.now = source.now
	target.introduce(target.queue()[4].Word.ID)
	if _, err := target.service.Restore(context.Background(), backup); err != nil {
		t.Fatal(err)
	}
	restored, err := json.Marshal(target.backup())
	if err != nil {
		t.Fatal(err)
	}
	if string(restored) != string(encoded) {
		t.Fatalf("got  %s\nwant %s", restored, encoded)
	}
	got, want := target.summary(), source.summary()
	got.WordCount, got.NewInRound, got.NewPages, got.NotIntroduced = want.WordCount, want.NewInRound, want.NewPages, want.NotIntroduced
	if !reflect.DeepEqual(got, want) {
		t.Fatalf("got %+v, want %+v", got, want)
	}
}

func (f *fixture) addReading() (*book.Store, int64) {
	f.t.Helper()
	store := book.NewStore(f.pool)
	paragraphs := []book.Paragraph{{Text: "A pen.", Translation: "一枝筆。"}}
	file := book.ImportFile{Readings: []book.ImportReading{{Title: "A Pen", Translation: "一枝筆", Page: 1, Extra: true, Paragraphs: paragraphs}}}
	if err := store.Import(context.Background(), file); err != nil {
		f.t.Fatal(err)
	}
	readings, err := store.Readings(context.Background())
	if err != nil {
		f.t.Fatal(err)
	}
	return store, readings[0].ID
}

func TestBackupKeepsFinishedReadings(t *testing.T) {
	source, target := newFixture(t, 1), newFixture(t, 1)
	sourceStore, id := source.addReading()
	if err := source.service.FinishReading(context.Background(), id, new(95)); err != nil {
		t.Fatal(err)
	}
	if err := sourceStore.LikeReading(context.Background(), id, true); err != nil {
		t.Fatal(err)
	}
	targetStore, id := target.addReading()
	for _, step := range []struct {
		backup   study.Backup
		finished bool
	}{{source.backup(), true}, {target.backup(), false}} {
		if _, err := target.service.Restore(context.Background(), step.backup); err != nil {
			t.Fatal(err)
		}
		reading, err := targetStore.Reading(context.Background(), id)
		if err != nil || reading.Finished != step.finished || reading.Liked != step.finished || (reading.ReadSeconds != nil && *reading.ReadSeconds == 95) != step.finished {
			t.Fatalf("got %+v, %v", reading, err)
		}
	}
}

func TestRestoreCountsTheReadingsThatAreNotImportedYet(t *testing.T) {
	ctx := context.Background()
	source, reading := readingFixture(t)
	source.answerReading(reading, "passage-gap", 1, false)
	if err := source.service.FinishReading(ctx, reading, nil); err != nil {
		t.Fatal(err)
	}
	store := book.NewStore(source.pool)
	own, err := store.AddArticle(ctx, book.Article{Title: "Mine", Text: "One."})
	if err != nil {
		t.Fatal(err)
	}
	for _, id := range []int64{reading, own} {
		if err := store.LikeReading(ctx, id, true); err != nil {
			t.Fatal(err)
		}
	}
	backup := source.backup()
	target := newFixture(t, 1)
	for _, want := range []int{1, 0} {
		missing, err := target.service.Restore(ctx, backup)
		if err != nil || missing != want {
			t.Fatalf("got %d missing readings, %v; want %d", missing, err, want)
		}
		if want == 1 {
			target.importReading("Where is the pen?", "Where is the box?")
		}
	}
	for _, title := range target.readingTitles() {
		if !title.Liked || title.Finished == title.Own || (title.GapsMissed == 1) == title.Own {
			t.Fatalf("got %+v", title)
		}
	}
}

func TestBackupKeepsArticles(t *testing.T) {
	ctx := context.Background()
	f := studied(t)
	store := book.NewStore(f.pool)
	first, err := store.AddArticle(ctx, book.Article{Title: "Mine", Text: "One.\nTwo."})
	if err != nil {
		t.Fatal(err)
	}
	if err := f.service.FinishReading(ctx, first, nil); err != nil {
		t.Fatal(err)
	}
	backup := f.backup()
	if err := store.DeleteArticle(ctx, first); err != nil {
		t.Fatal(err)
	}
	if _, err := store.AddArticle(ctx, book.Article{Title: "Later", Text: "Three."}); err != nil {
		t.Fatal(err)
	}
	if _, err := f.service.Restore(ctx, backup); err != nil {
		t.Fatal(err)
	}
	titles, err := store.Readings(ctx)
	if err != nil || len(titles) != 1 || titles[0].Title != "Mine" || !titles[0].Finished || !titles[0].Own {
		t.Fatalf("got %+v, %v", titles, err)
	}
	backup.Articles = nil
	if _, err := f.service.Restore(ctx, backup); err != nil {
		t.Fatal(err)
	}
	if titles, err := store.Readings(ctx); err != nil || len(titles) != 1 {
		t.Fatalf("got %+v, %v", titles, err)
	}
}

func TestRejectedRestoreKeepsProgress(t *testing.T) {
	f := studied(t)
	before := f.backup()
	change := map[string]func(*study.Backup){
		"version":          func(b *study.Backup) { b.Version = 2 },
		"rating":           func(b *study.Backup) { b.Cards[0].Reviews[0].Rating = "hard" },
		"duplicate word":   func(b *study.Backup) { b.Cards = append(b.Cards, b.Cards[0]) },
		"duplicate review": func(b *study.Backup) { b.Cards[1].Reviews[0].ID = b.Cards[0].Reviews[0].ID },
		"new per day":      func(b *study.Backup) { b.NewPerDay = 51 },
	}
	for name, apply := range change {
		broken := f.backup()
		apply(&broken)
		if _, err := f.service.Restore(context.Background(), broken); !errors.Is(err, study.ErrInvalidBackup) {
			t.Errorf("%s: got %v", name, err)
		}
	}
	unknown := f.backup()
	unknown.Cards[0].Headword = "not-imported"
	var missing study.MissingWordsError
	if _, err := f.service.Restore(context.Background(), unknown); !errors.As(err, &missing) || missing.Count != 1 {
		t.Errorf("unknown word: got %v", err)
	}
	if !reflect.DeepEqual(f.backup(), before) {
		t.Fatal("progress changed")
	}
}

func TestRestoredReviewCanStillBeUndone(t *testing.T) {
	f := newFixture(t, 1)
	id := f.queue()[0].Word.ID
	f.introduce(id)
	reviewID := uuid.New()
	if _, err := f.service.Review(context.Background(), id, reviewID, study.Easy); err != nil {
		t.Fatal(err)
	}
	if _, err := f.service.Restore(context.Background(), f.backup()); err != nil {
		t.Fatal(err)
	}
	if err := f.service.UndoReview(context.Background(), id, reviewID); err != nil {
		t.Fatal(err)
	}
	if s := f.summary(); s.ToRecall != 1 {
		t.Fatalf("got %+v", s)
	}
}

func TestBackupIsOverdueThirtyDaysAfterTheLastOne(t *testing.T) {
	f := newFixture(t, 1)
	expect := func(want bool) {
		t.Helper()
		if got := f.summary().BackupOverdue; got != want {
			t.Fatalf("%s: got %v", f.now.Format("2006-01-02"), got)
		}
	}
	expect(false)
	f.introduce(f.queue()[0].Word.ID)
	f.now = f.now.AddDate(0, 0, 29)
	expect(false)
	f.now = f.now.AddDate(0, 0, 1)
	expect(true)
	if _, err := f.service.AutomaticBackup(context.Background()); err != nil {
		t.Fatal(err)
	}
	expect(true)
	f.backup()
	expect(false)
	f.now = f.now.AddDate(0, 0, 30)
	expect(true)
}

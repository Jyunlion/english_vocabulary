package study_test

import (
	"context"
	"reflect"
	"testing"

	"github.com/google/uuid"

	"github.com/Jyunlion/english_vocabulary/backend/internal/study"
)

func TestBackupKeepsKeptSentences(t *testing.T) {
	ctx := context.Background()
	source, target := newFixture(t, 1), newFixture(t, 1)
	for _, text := range []string{"The lamp is on.", "The lamp is off."} {
		if err := source.service.KeepSentence(ctx, study.KeptSentence{ID: uuid.New(), Text: text, Source: "Lamps"}); err != nil {
			t.Fatal(err)
		}
	}
	backup := source.backup()
	if _, err := target.service.Restore(ctx, backup); err != nil {
		t.Fatal(err)
	}
	if got := target.backup().KeptSentences; len(got) != 2 || !reflect.DeepEqual(got, backup.KeptSentences) {
		t.Fatalf("got %+v", got)
	}
	backup.KeptSentences[1].Text = backup.KeptSentences[0].Text
	if _, err := target.service.Restore(ctx, backup); err == nil {
		t.Fatal("the same sentence was restored twice")
	}
	backup.KeptSentences = nil
	if _, err := target.service.Restore(ctx, backup); err != nil {
		t.Fatal(err)
	}
	if got := target.backup().KeptSentences; len(got) != 2 {
		t.Fatalf("an older backup removed sentences: %+v", got)
	}
}

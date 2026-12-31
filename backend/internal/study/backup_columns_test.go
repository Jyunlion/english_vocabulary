package study_test

import (
	"context"
	"reflect"
	"slices"
	"strings"
	"testing"

	"github.com/jackc/pgx/v5"

	"github.com/Jyunlion/english_vocabulary/backend/internal/study"
)

var tablesOutsideTheBackup = []string{
	"affixes", "audio_tracks", "glosses", "goose_db_version", "guide_pages", "guides", "last_import", "mix_ups", "near_synonyms", "new_sentences",
	"readings", "remembered_changes", "sections", "sessions", "word_collocations", "word_forms", "word_frequencies", "word_origins", "word_patterns", "word_usage_notes", "words",
}

var columnsOutsideTheBackup = map[string]string{
	"cards.word_id":                         "named by its section and spelling",
	"reviews.word_id":                       "listed under its card",
	"use_answers.word_id":                   "named by its section and spelling",
	"word_notes.word_id":                    "named by its section and spelling",
	"postponed_words.word_id":               "named by its section and spelling",
	"word_pairs.first_id":                   "named by its section and spelling",
	"word_pairs.second_id":                  "named by its section and spelling",
	"word_pairs.created_at":                 "only the order matters and the list keeps it",
	"reading_answers.reading_id":            "named by its title",
	"reading_answers.earlier_redone_on":     "only for undoing a second redo",
	"reading_answers.earlier_redone_right":  "only for undoing a second redo",
	"reading_answers.earlier_redone_id":     "only for undoing a second redo",
	"saved_words.id":                        "named by its term",
	"study_settings.id":                     "a single row",
	"study_settings.last_backup_on":         "set by the restore",
	"study_settings.extra_words":            "only for one day",
	"study_settings.extra_words_on":         "only for one day",
	"study_settings.amounts_changed_on":     "kept from before the restore",
	"study_settings.kept_amounts_on":        "only for one day",
	"study_settings.kept_new_per_day":       "only for one day",
	"study_settings.kept_reviews_per_round": "only for one day",
}

func TestEveryStudyColumnIsInTheBackupOrLeftOutOnPurpose(t *testing.T) {
	backedUp := map[string]any{
		"activities":       study.Activity{},
		"cards":            study.BackupCard{},
		"exam_results":     study.ExamResult{},
		"kept_sentences":   study.KeptSentence{},
		"postponed_words":  study.WordKey{},
		"reading_answers":  study.BackupReadingAnswer{},
		"remembered_terms": study.RememberedTerm{},
		"reviews":          study.BackupReview{},
		"saved_words":      study.SavedWord{},
		"study_settings":   study.Backup{},
		"use_answers":      study.BackupUseAnswer{},
		"word_notes":       study.BackupNote{},
		"word_pairs":       study.BackupPair{},
	}
	rows, err := newFixture(t, 1).pool.Query(context.Background(), `
		SELECT table_name::text, column_name::text FROM information_schema.columns WHERE table_schema = current_schema()`)
	if err != nil {
		t.Fatal(err)
	}
	var table, column string
	if _, err := pgx.ForEachRow(rows, []any{&table, &column}, func() error {
		if slices.Contains(tablesOutsideTheBackup, table) || columnsOutsideTheBackup[table+"."+column] != "" {
			return nil
		}
		if kept, isBackedUp := backedUp[table]; !isBackedUp || !hasField(reflect.TypeOf(kept), column) {
			t.Errorf("%s.%s is not in the backup", table, column)
		}
		return nil
	}); err != nil {
		t.Fatal(err)
	}
}

func hasField(kept reflect.Type, column string) bool {
	return slices.ContainsFunc(reflect.VisibleFields(kept), func(field reflect.StructField) bool {
		name, _, _ := strings.Cut(field.Tag.Get("json"), ",")
		return strings.EqualFold(name, strings.ReplaceAll(column, "_", ""))
	})
}

func TestARestoreKeepsWhatWasAskedForTomorrowAndUndoableRedos(t *testing.T) {
	ctx := context.Background()
	f, reading := readingFixture(t)
	word := f.queue()[0].Word.ID
	f.learn(word)
	if err := f.service.ReviewByTomorrow(ctx, []int64{word}); err != nil {
		t.Fatal(err)
	}
	f.answerReading(reading, "passage-gap", 1, false)
	f.now = f.now.AddDate(0, 0, 1)
	redone := f.answerReading(reading, "passage-gap", 1, true)
	before := f.card(word)
	if _, err := f.service.Restore(ctx, f.backup()); err != nil {
		t.Fatal(err)
	}
	if got := f.card(word); got != before {
		t.Fatalf("got %s, want %s", got, before)
	}
	if err := f.service.UndoPractice(ctx, redone); err != nil {
		t.Fatal(err)
	}
	if got := f.readingTitles()[0].GapsMissed; got != 1 {
		t.Fatalf("got %d", got)
	}
}

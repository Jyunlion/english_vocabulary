package study

import (
	"context"
	"errors"
	"fmt"
	"strings"
	"unicode/utf8"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
)

const maxNoteLength = 500

var ErrNoteTooLong = errors.New("note is too long")

type BackupNote struct {
	WordKey
	Text string `json:"text"`
}

func (s *Service) SetNote(ctx context.Context, wordID int64, text string) error {
	text = strings.TrimSpace(text)
	if utf8.RuneCountInString(text) > maxNoteLength {
		return ErrNoteTooLong
	}
	return s.store.setNote(ctx, wordID, text)
}

func (s *Store) setNote(ctx context.Context, wordID int64, text string) error {
	if text == "" {
		if _, err := s.pool.Exec(ctx, `DELETE FROM word_notes WHERE word_id = $1`, wordID); err != nil {
			return fmt.Errorf("delete note of word %d: %w", wordID, err)
		}
		return nil
	}
	_, err := s.pool.Exec(ctx, `
		INSERT INTO word_notes (word_id, text) VALUES ($1, $2)
		ON CONFLICT (word_id) DO UPDATE SET text = excluded.text`, wordID, text)
	var pgErr *pgconn.PgError
	if errors.As(err, &pgErr) && pgErr.Code == foreignKeyViolation {
		return ErrNotFound
	}
	if err != nil {
		return fmt.Errorf("save note of word %d: %w", wordID, err)
	}
	return nil
}

func backupNotes(ctx context.Context, tx pgx.Tx) ([]BackupNote, error) {
	rows, err := tx.Query(ctx, `
		SELECT s.part, s.group_title, s.affix, w.headword, n.text
		FROM word_notes n JOIN words w ON w.id = n.word_id JOIN sections s ON s.id = w.section_id
		ORDER BY n.word_id`)
	if err != nil {
		return nil, err
	}
	return pgx.CollectRows(rows, pgx.RowToStructByPos[BackupNote])
}

func restoreNotes(ctx context.Context, tx pgx.Tx, notes []BackupNote, wordIDs map[WordKey]int64) error {
	if notes == nil {
		return nil
	}
	if _, err := tx.Exec(ctx, `DELETE FROM word_notes`); err != nil {
		return err
	}
	rows := make([][]any, 0, len(notes))
	missing := 0
	for _, note := range notes {
		id, found := wordIDs[note.WordKey]
		if !found {
			missing++
			continue
		}
		rows = append(rows, []any{id, note.Text})
	}
	if missing > 0 {
		return MissingWordsError{Count: missing}
	}
	_, err := tx.CopyFrom(ctx, pgx.Identifier{"word_notes"}, []string{"word_id", "text"}, pgx.CopyFromRows(rows))
	return err
}

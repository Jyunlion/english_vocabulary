package study

import (
	"context"
	"fmt"

	"github.com/jackc/pgx/v5"
)

func (s *Service) Postpone(ctx context.Context, wordID int64) error {
	tag, err := s.store.pool.Exec(ctx, `
		INSERT INTO postponed_words (word_id) `+sameHeadword+`
		ON CONFLICT (word_id) DO UPDATE SET word_id = excluded.word_id`, wordID)
	if err != nil {
		return fmt.Errorf("postpone word %d: %w", wordID, err)
	}
	if tag.RowsAffected() == 0 {
		return ErrNotFound
	}
	return nil
}

func (s *Service) StopPostponing(ctx context.Context, wordID int64) error {
	if _, err := s.store.pool.Exec(ctx, `DELETE FROM postponed_words WHERE word_id IN (`+sameHeadword+`)`, wordID); err != nil {
		return fmt.Errorf("stop postponing word %d: %w", wordID, err)
	}
	return nil
}

func (s *Service) PostponedWords(ctx context.Context) ([]SearchResult, error) {
	rows, err := s.store.pool.Query(ctx, `
		SELECT min(word_id) FROM postponed_words JOIN words ON words.id = word_id
		WHERE word_id NOT IN (SELECT word_id FROM cards)
		GROUP BY lower(headword) ORDER BY min(word_id)`)
	if err != nil {
		return nil, fmt.Errorf("list postponed words: %w", err)
	}
	ids, err := pgx.CollectRows(rows, pgx.RowTo[int64])
	if err != nil {
		return nil, fmt.Errorf("read postponed words: %w", err)
	}
	return s.searchResults(ctx, "", ids)
}

func (s *Store) postponedWordIDs(ctx context.Context) (map[int64]bool, error) {
	rows, err := s.pool.Query(ctx, `SELECT word_id FROM postponed_words`)
	if err != nil {
		return nil, fmt.Errorf("list postponed words: %w", err)
	}
	ids, err := pgx.CollectRows(rows, pgx.RowTo[int64])
	if err != nil {
		return nil, fmt.Errorf("read postponed words: %w", err)
	}
	postponed := make(map[int64]bool, len(ids))
	for _, id := range ids {
		postponed[id] = true
	}
	return postponed, nil
}

func backupPostponed(ctx context.Context, tx pgx.Tx) ([]WordKey, error) {
	rows, err := tx.Query(ctx, `
		SELECT s.part, s.group_title, s.affix, w.headword
		FROM postponed_words JOIN words w ON w.id = word_id JOIN sections s ON s.id = w.section_id
		ORDER BY word_id`)
	if err != nil {
		return nil, err
	}
	return pgx.CollectRows(rows, pgx.RowToStructByPos[WordKey])
}

func restorePostponed(ctx context.Context, tx pgx.Tx, words []WordKey, wordIDs map[WordKey]int64) error {
	if words == nil {
		return nil
	}
	if _, err := tx.Exec(ctx, `DELETE FROM postponed_words`); err != nil {
		return err
	}
	ids := make([]int64, 0, len(words))
	for _, word := range words {
		id, found := wordIDs[word]
		if !found {
			return MissingWordsError{Count: 1}
		}
		ids = append(ids, id)
	}
	_, err := tx.Exec(ctx, `INSERT INTO postponed_words (word_id) SELECT unnest($1::bigint[]) ON CONFLICT DO NOTHING`, ids)
	return err
}

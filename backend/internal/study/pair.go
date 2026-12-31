package study

import (
	"context"
	"errors"
	"fmt"
	"slices"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
)

var ErrSameWord = errors.New("a word cannot be paired with itself")

type BackupPair struct {
	First  WordKey `json:"first"`
	Second WordKey `json:"second"`
}

func (s *Service) PairWords(ctx context.Context, wordID, otherID int64) error {
	if wordID == otherID {
		return ErrSameWord
	}
	return s.store.pairWords(ctx, wordID, otherID)
}

func (s *Service) UnpairWords(ctx context.Context, wordID, otherID int64) error {
	return s.store.unpairWords(ctx, wordID, otherID)
}

func (s *Store) pairWords(ctx context.Context, wordID, otherID int64) error {
	_, err := s.pool.Exec(ctx, `
		INSERT INTO word_pairs (first_id, second_id) VALUES (LEAST($1::bigint, $2), GREATEST($1::bigint, $2))
		ON CONFLICT DO NOTHING`, wordID, otherID)
	var pgErr *pgconn.PgError
	if errors.As(err, &pgErr) && pgErr.Code == foreignKeyViolation {
		return ErrNotFound
	}
	if err != nil {
		return fmt.Errorf("pair words %d and %d: %w", wordID, otherID, err)
	}
	return nil
}

func (s *Store) unpairWords(ctx context.Context, wordID, otherID int64) error {
	_, err := s.pool.Exec(ctx, `
		DELETE FROM word_pairs WHERE first_id = LEAST($1::bigint, $2) AND second_id = GREATEST($1::bigint, $2)`, wordID, otherID)
	if err != nil {
		return fmt.Errorf("unpair words %d and %d: %w", wordID, otherID, err)
	}
	return nil
}

func (s *Store) pairs(ctx context.Context) ([][2]int64, error) {
	rows, err := s.pool.Query(ctx, `SELECT ARRAY[first_id, second_id] FROM word_pairs ORDER BY created_at DESC, first_id, second_id`)
	if err != nil {
		return nil, fmt.Errorf("list word pairs: %w", err)
	}
	return pgx.CollectRows(rows, pgx.RowTo[[2]int64])
}

func partnersOf(wordID int64, pairs [][2]int64) []int64 {
	partners := []int64{}
	for _, pair := range pairs {
		switch wordID {
		case pair[0]:
			partners = append(partners, pair[1])
		case pair[1]:
			partners = append(partners, pair[0])
		}
	}
	return partners
}

func pairsAmong(wordIDs []int64, pairs [][2]int64) [][2]int64 {
	return slices.DeleteFunc(slices.Clone(pairs), func(pair [2]int64) bool {
		return !slices.Contains(wordIDs, pair[0]) || !slices.Contains(wordIDs, pair[1])
	})
}

func backupPairs(ctx context.Context, tx pgx.Tx) ([]BackupPair, error) {
	rows, err := tx.Query(ctx, `
		SELECT s.part, s.group_title, s.affix, w.headword, other_s.part, other_s.group_title, other_s.affix, other.headword
		FROM word_pairs p
		JOIN words w ON w.id = p.first_id JOIN sections s ON s.id = w.section_id
		JOIN words other ON other.id = p.second_id JOIN sections other_s ON other_s.id = other.section_id
		ORDER BY p.created_at, p.first_id, p.second_id`)
	if err != nil {
		return nil, err
	}
	pairs := []BackupPair{}
	var pair BackupPair
	_, err = pgx.ForEachRow(rows, []any{
		&pair.First.Part, &pair.First.Group, &pair.First.Affix, &pair.First.Headword,
		&pair.Second.Part, &pair.Second.Group, &pair.Second.Affix, &pair.Second.Headword,
	}, func() error {
		pairs = append(pairs, pair)
		return nil
	})
	return pairs, err
}

func restorePairs(ctx context.Context, tx pgx.Tx, pairs []BackupPair, wordIDs map[WordKey]int64) error {
	if pairs == nil {
		return nil
	}
	if _, err := tx.Exec(ctx, `DELETE FROM word_pairs`); err != nil {
		return err
	}
	missing := 0
	batch := &pgx.Batch{}
	for i, pair := range pairs {
		first, hasFirst := wordIDs[pair.First]
		second, hasSecond := wordIDs[pair.Second]
		if !hasFirst || !hasSecond {
			missing++
			continue
		}
		batch.Queue(`
			INSERT INTO word_pairs (first_id, second_id, created_at)
			VALUES (LEAST($1::bigint, $2), GREATEST($1::bigint, $2), now() + $3 * interval '1 microsecond')
			ON CONFLICT DO NOTHING`, first, second, i)
	}
	if missing > 0 {
		return MissingWordsError{Count: missing}
	}
	return tx.SendBatch(ctx, batch).Close()
}

package study

import (
	"context"
	"fmt"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
)

const sameHeadword = `
	SELECT same.id FROM words same JOIN words word ON lower(same.headword) = lower(word.headword) WHERE word.id = $1`

type learnedBefore struct {
	card
	page int
}

func (s *Store) learnedBefore(ctx context.Context) (map[int64]learnedBefore, error) {
	rows, err := s.pool.Query(ctx, `
		SELECT DISTINCT ON (word.id) word.id, same.page, c.introduced_on, c.due_on, c.stability, c.difficulty, c.last_reviewed_on
		FROM words word JOIN words same ON lower(same.headword) = lower(word.headword) AND same.id <> word.id
		JOIN cards c ON c.word_id = same.id AND c.last_reviewed_on IS NOT NULL
		WHERE NOT EXISTS (SELECT 1 FROM cards WHERE word_id = word.id)
		ORDER BY word.id, c.last_reviewed_on DESC, same.page`)
	if err != nil {
		return nil, fmt.Errorf("list repeated words: %w", err)
	}
	before := map[int64]learnedBefore{}
	var item learnedBefore
	_, err = pgx.ForEachRow(rows, []any{&item.WordID, &item.page, &item.IntroducedOn, &item.DueOn, &item.Stability, &item.Difficulty, &item.LastReviewedOn}, func() error {
		before[item.WordID] = item
		return nil
	})
	if err != nil {
		return nil, fmt.Errorf("read repeated words: %w", err)
	}
	return before, nil
}

func cardForReview(ctx context.Context, tx pgx.Tx, wordID int64, today time.Time) (current card, repeats bool, err error) {
	rows, err := tx.Query(ctx, `
		SELECT word_id, introduced_on, due_on, stability, difficulty, last_reviewed_on
		FROM cards WHERE word_id IN (`+sameHeadword+`) ORDER BY word_id FOR UPDATE`, wordID)
	if err != nil {
		return card{}, false, err
	}
	cards, err := pgx.CollectRows(rows, pgx.RowToStructByPos[card])
	if err != nil {
		return card{}, false, err
	}
	var own, before *card
	for i, c := range cards {
		if c.WordID == wordID {
			own = &cards[i]
		} else if c.LastReviewedOn != nil && (before == nil || c.LastReviewedOn.After(*before.LastReviewedOn)) {
			before = &cards[i]
		}
	}
	if own != nil && (own.LastReviewedOn != nil || before == nil) {
		return *own, false, nil
	}
	if before == nil {
		return card{}, false, ErrNotFound
	}
	_, err = tx.Exec(ctx, `
		INSERT INTO cards (word_id, introduced_on, due_on) VALUES ($1, $2, $2)
		ON CONFLICT (word_id) DO NOTHING`, wordID, today)
	current = *before
	current.WordID = wordID
	return current, true, err
}

func saveMemory(ctx context.Context, tx pgx.Tx, c card) error {
	_, err := tx.Exec(ctx, `
		UPDATE cards SET due_on = $2, stability = $3, difficulty = $4, last_reviewed_on = $5
		WHERE word_id IN (`+sameHeadword+`)`,
		c.WordID, c.DueOn, c.Stability, c.Difficulty, c.LastReviewedOn)
	return err
}

func restoreMemory(ctx context.Context, tx pgx.Tx, wordID int64, reviewID uuid.UUID) error {
	prior := card{WordID: wordID}
	var reviewedOn time.Time
	err := tx.QueryRow(ctx, `
		DELETE FROM reviews WHERE id = $1
		RETURNING prior_due_on, prior_stability, prior_difficulty, prior_last_reviewed_on, reviewed_on`, reviewID,
	).Scan(&prior.DueOn, &prior.Stability, &prior.Difficulty, &prior.LastReviewedOn, &reviewedOn)
	if err != nil {
		return err
	}
	if err := saveMemory(ctx, tx, prior); err != nil {
		return err
	}
	if prior.LastReviewedOn == nil {
		if _, err := tx.Exec(ctx, `DELETE FROM cards WHERE word_id = $1 AND already_known AND introduced_on = $2`, wordID, reviewedOn); err != nil {
			return err
		}
		_, err := tx.Exec(ctx, `UPDATE cards SET already_known = false WHERE word_id = $1`, wordID)
		return err
	}
	return removeRepeatWithoutReviews(ctx, tx, wordID)
}

func removeRepeatWithoutReviews(ctx context.Context, tx pgx.Tx, wordID int64) error {
	_, err := tx.Exec(ctx, `
		DELETE FROM cards WHERE word_id = $1
		AND NOT EXISTS (SELECT 1 FROM reviews WHERE word_id = $1)
		AND EXISTS (SELECT 1 FROM cards other WHERE other.word_id <> $1 AND other.word_id IN (`+sameHeadword+`))`, wordID)
	return err
}

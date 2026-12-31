package study

import (
	"context"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
)

func (c card) isReviewedAfter(day time.Time) bool {
	return c.LastReviewedOn != nil && c.LastReviewedOn.After(day)
}

func recordLateReview(ctx context.Context, tx pgx.Tx, current card, reviewID uuid.UUID, rating Rating, day time.Time) error {
	if err := saveMemory(ctx, tx, current); err != nil {
		return err
	}
	_, err := tx.Exec(ctx, `
		WITH same_word AS (
			SELECT * FROM reviews WHERE word_id IN (`+sameHeadword+`)
		), place AS (
			SELECT max(reviewed_on) FILTER (WHERE reviewed_on <= $4) AS last_on,
			       coalesce(max(reviewed_at) FILTER (WHERE reviewed_on <= $4) + interval '1 microsecond',
			                min(reviewed_at) - interval '1 microsecond', now()) AS reviewed_at
			FROM same_word
		), next AS (
			SELECT prior_due_on, prior_stability, prior_difficulty, prior_last_reviewed_on
			FROM same_word WHERE reviewed_on > $4 ORDER BY reviewed_at LIMIT 1
		)
		INSERT INTO reviews (id, word_id, rating, reviewed_on, reviewed_at, is_late,
			prior_due_on, prior_stability, prior_difficulty, prior_last_reviewed_on)
		SELECT $2, $1, $3, $4, place.reviewed_at, true,
		       prior_due_on, prior_stability, prior_difficulty, greatest(prior_last_reviewed_on, last_on)
		FROM place LEFT JOIN next ON true`, current.WordID, reviewID, rating, day)
	return err
}

func removeLateReview(ctx context.Context, tx pgx.Tx, wordID int64, reviewID uuid.UUID) error {
	if _, err := tx.Exec(ctx, `DELETE FROM reviews WHERE id = $1`, reviewID); err != nil {
		return err
	}
	return removeRepeatWithoutReviews(ctx, tx, wordID)
}

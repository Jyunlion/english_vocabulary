package study

import (
	"context"
	"errors"
	"fmt"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
	"github.com/jackc/pgx/v5/pgxpool"
)

const foreignKeyViolation = "23503"

const firstRecalledOnDay = `
	EXISTS (
		SELECT 1 FROM reviews
		WHERE reviews.word_id = cards.word_id AND reviewed_on = $1::date
		  AND prior_due_on IS NOT NULL AND prior_last_reviewed_on IS NULL)`

const countCarriedOver = `
	(SELECT count(*) FROM cards WHERE introduced_on < $1::date AND NOT already_known AND (
		last_reviewed_on IS NULL OR ` + firstRecalledOnDay + `))`

const countKnownAfterSeenEarlier = `
	(SELECT count(*) FROM cards WHERE introduced_on < $1::date AND already_known AND ` + firstRecalledOnDay + `)`

const bornFromReview = `
	coalesce((SELECT prior_last_reviewed_on IS NOT NULL FROM reviews
		WHERE reviews.word_id = cards.word_id ORDER BY reviewed_at LIMIT 1), false)`

type Store struct {
	pool *pgxpool.Pool
}

func NewStore(pool *pgxpool.Pool) *Store {
	return &Store{pool: pool}
}

type dayCounts struct {
	introduced       int
	reviewed         int
	recalled         int
	carriedOver      int
	reviewsDone      int
	repeats          int
	known            int
	knownSeenEarlier int
}

func (s *Store) cards(ctx context.Context) (map[int64]card, error) {
	rows, err := s.pool.Query(ctx, `
		SELECT word_id, introduced_on, due_on, stability, difficulty, last_reviewed_on FROM cards`)
	if err != nil {
		return nil, fmt.Errorf("list cards: %w", err)
	}
	list, err := pgx.CollectRows(rows, pgx.RowToStructByPos[card])
	if err != nil {
		return nil, fmt.Errorf("read cards: %w", err)
	}
	cards := make(map[int64]card, len(list))
	for _, c := range list {
		cards[c.WordID] = c
	}
	return cards, nil
}

func (s *Store) knownWordIDs(ctx context.Context) (map[int64]bool, error) {
	rows, err := s.pool.Query(ctx, `
		SELECT word_id FROM cards JOIN words ON words.id = word_id WHERE already_known
			AND lower(headword) NOT IN (SELECT lower(headword) FROM reviews JOIN words ON words.id = word_id WHERE rating = $1)`, Forgot)
	if err != nil {
		return nil, fmt.Errorf("list known words: %w", err)
	}
	known := map[int64]bool{}
	var id int64
	_, err = pgx.ForEachRow(rows, []any{&id}, func() error {
		known[id] = true
		return nil
	})
	if err != nil {
		return nil, fmt.Errorf("read known words: %w", err)
	}
	return known, nil
}

func (s *Store) dueWordIDs(ctx context.Context, today time.Time) ([]int64, error) {
	rows, err := s.pool.Query(ctx, `
		SELECT word_id FROM (
			SELECT DISTINCT ON (lower(headword)) word_id, stability, last_reviewed_on, due_on,
				coalesce(wanted_on <= $1 AND last_reviewed_on < wanted_on, false) AS is_wanted
			FROM cards JOIN words ON words.id = word_id WHERE due_on <= $1
			ORDER BY lower(headword), last_reviewed_on NULLS LAST,
				(SELECT max(reviewed_at) FROM reviews WHERE reviews.word_id = cards.word_id) NULLS FIRST, word_id) due
		ORDER BY is_wanted DESC, due_on - last_reviewed_on <= $2 DESC NULLS LAST, ($1::date - last_reviewed_on) / greatest(stability, 0.1) DESC NULLS LAST, word_id`, today, promisedDays)
	if err != nil {
		return nil, fmt.Errorf("list due cards: %w", err)
	}
	return pgx.CollectRows(rows, pgx.RowTo[int64])
}

func (s *Store) missesOn(ctx context.Context, day time.Time) (map[int64]int, error) {
	return s.countByWord(ctx, `
		SELECT same.id, count(*) FROM reviews
		JOIN words word ON word.id = word_id
		JOIN words same ON lower(same.headword) = lower(word.headword)
		WHERE reviewed_on = $1 AND rating = $2 GROUP BY same.id`, day, Forgot)
}

func (s *Store) askedForReview(ctx context.Context, day time.Time) (map[int64]int, error) {
	return s.countByWord(ctx, `
		SELECT same.id, count(*) FROM reviews
		JOIN cards ON cards.word_id = reviews.word_id
		JOIN words word ON word.id = reviews.word_id
		JOIN words same ON lower(same.headword) = lower(word.headword)
		WHERE reviewed_on = $1 AND prior_last_reviewed_on < $1 AND introduced_on < $1
		GROUP BY same.id`, day)
}

func (s *Store) repeatedOnOtherPages(ctx context.Context, wordIDs []int64) (map[int64]int, error) {
	return s.countByWord(ctx, `
		SELECT same.id, count(*) FROM words word
		JOIN words same ON lower(same.headword) = lower(word.headword) AND same.id <> word.id
		WHERE word.id = ANY($1) GROUP BY same.id`, wordIDs)
}

func (s *Store) daysForgotten(ctx context.Context, wordIDs []int64) (map[int64]int, error) {
	return s.countByWord(ctx, `
		SELECT same.id, count(DISTINCT reviewed_on) FROM words same
		JOIN words word ON lower(word.headword) = lower(same.headword)
		JOIN reviews ON word_id = word.id
		WHERE same.id = ANY($1) AND rating = $2 AND prior_last_reviewed_on < reviewed_on
		GROUP BY same.id`, wordIDs, Forgot)
}

func (s *Store) reviewDaysBefore(ctx context.Context, wordIDs []int64, day time.Time) (map[int64]int, error) {
	return s.countByWord(ctx, `
		SELECT word_id, count(DISTINCT reviewed_on) FROM reviews
		WHERE word_id = ANY($1) AND reviewed_on < $2
		GROUP BY word_id`, wordIDs, day)
}

func (s *Store) daysAwayBefore(ctx context.Context, day time.Time) (int, error) {
	var days int
	err := s.pool.QueryRow(ctx, `SELECT coalesce($1::date - max(reviewed_on), 0) FROM reviews WHERE reviewed_on < $1`, day).Scan(&days)
	if err != nil {
		return 0, fmt.Errorf("find the last day of study: %w", err)
	}
	return days, nil
}

func (s *Store) countByWord(ctx context.Context, query string, args ...any) (map[int64]int, error) {
	rows, err := s.pool.Query(ctx, query, args...)
	if err != nil {
		return nil, fmt.Errorf("count reviews: %w", err)
	}
	counts := map[int64]int{}
	var id int64
	var count int
	_, err = pgx.ForEachRow(rows, []any{&id, &count}, func() error {
		counts[id] = count
		return nil
	})
	if err != nil {
		return nil, fmt.Errorf("read review counts: %w", err)
	}
	return counts, nil
}

func (s *Store) countsOn(ctx context.Context, day time.Time) (dayCounts, error) {
	var counts dayCounts
	err := s.pool.QueryRow(ctx, `
		SELECT (SELECT count(*) FROM cards WHERE introduced_on = $1),
		       (SELECT count(DISTINCT word_id) FROM reviews WHERE reviewed_on = $1),
		       (SELECT count(*) FROM (
		           SELECT DISTINCT ON (word_id) rating FROM reviews
		           WHERE reviewed_on = $1 ORDER BY word_id, reviewed_at DESC) latest WHERE rating <> $2),
		       `+countCarriedOver+`,
		       (SELECT count(*) FROM cards WHERE last_reviewed_on = $1 AND due_on > $1 AND introduced_on < $1 AND EXISTS (
		           SELECT 1 FROM reviews
		           WHERE reviews.word_id = cards.word_id AND reviewed_on = $1 AND prior_last_reviewed_on < $1)),
		       (SELECT count(*) FROM cards WHERE introduced_on = $1 AND `+bornFromReview+`),
		       (SELECT count(*) FROM cards WHERE introduced_on = $1 AND already_known),
		       `+countKnownAfterSeenEarlier, day, Forgot,
	).Scan(&counts.introduced, &counts.reviewed, &counts.recalled, &counts.carriedOver, &counts.reviewsDone, &counts.repeats, &counts.known, &counts.knownSeenEarlier)
	if err != nil {
		return counts, fmt.Errorf("count day: %w", err)
	}
	counts.introduced += counts.knownSeenEarlier
	counts.known += counts.knownSeenEarlier
	return counts, nil
}

func (s *Store) studyDays(ctx context.Context) ([]time.Time, error) {
	rows, err := s.pool.Query(ctx, `
		SELECT introduced_on FROM cards UNION SELECT reviewed_on FROM reviews`)
	if err != nil {
		return nil, fmt.Errorf("list study days: %w", err)
	}
	return pgx.CollectRows(rows, pgx.RowTo[time.Time])
}

func (s *Store) settings(ctx context.Context) (settings, error) {
	var saved settings
	err := s.pool.QueryRow(ctx, `SELECT new_per_day, reviews_per_round FROM study_settings`).Scan(&saved.newPerDay, &saved.reviewsPerRound)
	if err != nil {
		return settings{}, fmt.Errorf("read settings: %w", err)
	}
	return saved, nil
}

func (s *Store) amountsOn(ctx context.Context, day time.Time) (amounts, error) {
	var saved amounts
	err := s.pool.QueryRow(ctx, `
		SELECT new_per_day, reviews_per_round, amounts_changed_on,
		       CASE WHEN kept_amounts_on = $1 THEN kept_new_per_day ELSE new_per_day END,
		       CASE WHEN kept_amounts_on = $1 THEN kept_reviews_per_round ELSE reviews_per_round END
		FROM study_settings`, day,
	).Scan(&saved.chosen.newPerDay, &saved.chosen.reviewsPerRound, &saved.changedOn, &saved.onDay.newPerDay, &saved.onDay.reviewsPerRound)
	if err != nil {
		return amounts{}, fmt.Errorf("read the amounts of a day: %w", err)
	}
	return saved, nil
}

func (s *Store) examPlan(ctx context.Context) (examPlan, error) {
	var saved examPlan
	err := s.pool.QueryRow(ctx, `SELECT target_on, days_per_week FROM study_settings`).Scan(&saved.targetOn, &saved.daysPerWeek)
	if err != nil {
		return examPlan{}, fmt.Errorf("read exam plan: %w", err)
	}
	return saved, nil
}

func (s *Store) setTarget(ctx context.Context, day *time.Time) error {
	if _, err := s.pool.Exec(ctx, `UPDATE study_settings SET target_on = $1`, day); err != nil {
		return fmt.Errorf("save target: %w", err)
	}
	return nil
}

func (s *Store) setDaysPerWeek(ctx context.Context, count int) error {
	if _, err := s.pool.Exec(ctx, `UPDATE study_settings SET days_per_week = NULLIF($1, 0)`, count); err != nil {
		return fmt.Errorf("save days per week: %w", err)
	}
	return nil
}

type amount string

const (
	newPerDay       amount = "new_per_day"
	reviewsPerRound amount = "reviews_per_round"
)

func (s *Store) setAmount(ctx context.Context, name amount, count int, today time.Time) error {
	column := string(name)
	if _, err := s.pool.Exec(ctx, `UPDATE study_settings SET `+column+` = $1, amounts_changed_on = $2, kept_amounts_on = NULL WHERE `+column+` <> $1`, count, today); err != nil {
		return fmt.Errorf("save settings: %w", err)
	}
	return nil
}

func (s *Store) setAmountFromTomorrow(ctx context.Context, name amount, count int, today time.Time) error {
	column := string(name)
	_, err := s.pool.Exec(ctx, `
		UPDATE study_settings SET `+column+` = $1, amounts_changed_on = $2::date + 1, kept_amounts_on = $2,
			kept_new_per_day = CASE WHEN kept_amounts_on = $2 THEN kept_new_per_day ELSE new_per_day END,
			kept_reviews_per_round = CASE WHEN kept_amounts_on = $2 THEN kept_reviews_per_round ELSE reviews_per_round END
		WHERE `+column+` <> $1`, count, today)
	if err != nil {
		return fmt.Errorf("save settings from tomorrow: %w", err)
	}
	return nil
}

func (s *Store) learnedThroughPage(ctx context.Context) (int, error) {
	var page int
	err := s.pool.QueryRow(ctx, `
		SELECT coalesce(min(page) FILTER (WHERE c.last_reviewed_on IS NULL AND p.word_id IS NULL) - 1, max(page), 0)
		FROM words w LEFT JOIN cards c ON c.word_id = w.id LEFT JOIN postponed_words p ON p.word_id = w.id`).Scan(&page)
	if err != nil {
		return 0, fmt.Errorf("find learned pages: %w", err)
	}
	return page, nil
}

func (s *Store) pagesNotLearned(ctx context.Context) ([]int, error) {
	rows, err := s.pool.Query(ctx, `
		SELECT page FROM words w LEFT JOIN cards c ON c.word_id = w.id
		WHERE c.last_reviewed_on IS NULL AND w.id NOT IN (SELECT word_id FROM postponed_words) ORDER BY page`)
	if err != nil {
		return nil, fmt.Errorf("list pages not learned: %w", err)
	}
	pages, err := pgx.CollectRows(rows, pgx.RowTo[int])
	if err != nil {
		return nil, fmt.Errorf("read pages not learned: %w", err)
	}
	return pages, nil
}

func (s *Store) pagesOf(ctx context.Context, wordIDs []int64) ([]int, error) {
	return s.pages(ctx, `SELECT DISTINCT page FROM words WHERE id = ANY ($1) ORDER BY page`, wordIDs)
}

func (s *Store) pagesIntroducedOn(ctx context.Context, day time.Time) ([]int, error) {
	return s.pages(ctx, `
		SELECT DISTINCT page FROM words JOIN cards ON word_id = id
		WHERE introduced_on = $1 AND NOT already_known ORDER BY page`, day)
}

func (s *Store) pages(ctx context.Context, query string, argument any) ([]int, error) {
	rows, err := s.pool.Query(ctx, query, argument)
	if err != nil {
		return nil, fmt.Errorf("list pages: %w", err)
	}
	pages, err := pgx.CollectRows(rows, pgx.RowTo[int])
	if err != nil {
		return nil, fmt.Errorf("read pages: %w", err)
	}
	return pages, nil
}

func (s *Store) extraWords(ctx context.Context, today time.Time) (int, error) {
	var count int
	err := s.pool.QueryRow(ctx, `
		SELECT CASE WHEN extra_words_on = $1 THEN extra_words ELSE 0 END FROM study_settings`, today).Scan(&count)
	if err != nil {
		return 0, fmt.Errorf("read extra words: %w", err)
	}
	return count, nil
}

func (s *Store) addExtraWords(ctx context.Context, today time.Time, step, goal int) error {
	_, err := s.pool.Exec(ctx, `
		UPDATE study_settings SET
			extra_words_on = $1::date,
			extra_words = $2::int + greatest(0,
				(SELECT count(*) FROM cards WHERE introduced_on = $1::date AND NOT already_known) + `+countCarriedOver+` - $3::int)`, today, step, goal)
	if err != nil {
		return fmt.Errorf("add extra words: %w", err)
	}
	return nil
}

func (s *Store) introduce(ctx context.Context, wordID int64, today time.Time) error {
	_, err := s.pool.Exec(ctx, `
		INSERT INTO cards (word_id, introduced_on, due_on) VALUES ($1, $2, $2)
		ON CONFLICT (word_id) DO NOTHING`, wordID, today)
	var pgErr *pgconn.PgError
	if errors.As(err, &pgErr) && pgErr.Code == foreignKeyViolation {
		return ErrNotFound
	}
	if err != nil {
		return fmt.Errorf("introduce word: %w", err)
	}
	return nil
}

func (s *Store) review(ctx context.Context, wordID int64, reviewID uuid.UUID, rating Rating, known bool, today time.Time) (card, error) {
	var reviewed card
	err := pgx.BeginFunc(ctx, s.pool, func(tx pgx.Tx) error {
		current, repeats, err := cardForReview(ctx, tx, wordID, today)
		if err != nil {
			return err
		}
		var repeated bool
		err = tx.QueryRow(ctx, `SELECT EXISTS (SELECT 1 FROM reviews WHERE id = $1)`, reviewID).Scan(&repeated)
		if err != nil {
			return err
		}
		if repeated {
			reviewed = current
			return nil
		}
		if current.isReviewedAfter(today) {
			reviewed = current
			return recordLateReview(ctx, tx, current, reviewID, rating, today)
		}
		today = current.earliestReviewOn(today)
		if current.DueOn.After(today) && !repeats {
			return ErrNotDue
		}
		var missed int
		err = tx.QueryRow(ctx, `
			SELECT count(*) FROM reviews WHERE word_id IN (`+sameHeadword+`) AND reviewed_on = $2 AND rating = $3`, wordID, today, Forgot).Scan(&missed)
		if err != nil {
			return err
		}
		reviewed = current.after(rating, today)
		if rating == Forgot && missed+1 >= missesPerDay {
			reviewed.DueOn = today.AddDate(0, 0, 1)
		}
		isFirstKnown := known && current.LastReviewedOn == nil
		if isFirstKnown {
			if reviewed.DueOn, err = quietDayToConfirm(ctx, tx, reviewed.DueOn, today); err != nil {
				return err
			}
		}
		if err := saveMemory(ctx, tx, reviewed); err != nil {
			return err
		}
		if isFirstKnown {
			if _, err := tx.Exec(ctx, `UPDATE cards SET already_known = true WHERE word_id = $1`, wordID); err != nil {
				return err
			}
		}
		_, err = tx.Exec(ctx, `
			INSERT INTO reviews (id, word_id, rating, reviewed_on,
				prior_due_on, prior_stability, prior_difficulty, prior_last_reviewed_on)
			VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
			reviewID, wordID, rating, today,
			current.DueOn, current.Stability, current.Difficulty, current.LastReviewedOn)
		return err
	})
	if err != nil {
		return card{}, fmt.Errorf("review word %d: %w", wordID, err)
	}
	return reviewed, nil
}

func (s *Store) undoReview(ctx context.Context, wordID int64, reviewID uuid.UUID) error {
	err := pgx.BeginFunc(ctx, s.pool, func(tx pgx.Tx) error {
		if _, err := tx.Exec(ctx, `SELECT 1 FROM cards WHERE word_id = $1 FOR UPDATE`, wordID); err != nil {
			return err
		}
		var exists, undoable, isLate bool
		err := tx.QueryRow(ctx, `
			SELECT count(*) > 0,
			       coalesce(bool_and(r.prior_due_on IS NOT NULL AND NOT EXISTS (
			           SELECT 1 FROM reviews later
			           WHERE later.word_id = r.word_id AND later.reviewed_at > r.reviewed_at AND NOT later.is_late)), false),
			       coalesce(bool_or(r.is_late), false)
			FROM reviews r WHERE r.id = $1 AND r.word_id = $2`, reviewID, wordID).Scan(&exists, &undoable, &isLate)
		if err != nil {
			return err
		}
		if !exists {
			return nil
		}
		if isLate {
			return removeLateReview(ctx, tx, wordID, reviewID)
		}
		if !undoable {
			return ErrNotUndoable
		}
		return restoreMemory(ctx, tx, wordID, reviewID)
	})
	if err != nil {
		return fmt.Errorf("undo review of word %d: %w", wordID, err)
	}
	return nil
}

func (s *Store) markUnsure(ctx context.Context, wordIDs []int64, today time.Time) error {
	tomorrow := today.AddDate(0, 0, 1)
	err := pgx.BeginFunc(ctx, s.pool, func(tx pgx.Tx) error {
		_, err := tx.Exec(ctx, `
			UPDATE cards SET wanted_on = $2 WHERE word_id IN (
				SELECT same.id FROM words same JOIN words word ON lower(same.headword) = lower(word.headword) WHERE word.id = ANY($1))`,
			wordIDs, tomorrow)
		if err != nil {
			return err
		}
		rows, err := tx.Query(ctx, `
			SELECT word_id, introduced_on, due_on, stability, difficulty, last_reviewed_on
			FROM cards WHERE due_on > $2 AND NOT (due_on = $3 AND last_reviewed_on = $2) AND word_id IN (
				SELECT same.id FROM words same JOIN words word ON lower(same.headword) = lower(word.headword) WHERE word.id = ANY($1))
			ORDER BY word_id FOR UPDATE`, wordIDs, today, tomorrow)
		if err != nil {
			return err
		}
		cards, err := pgx.CollectRows(rows, pgx.RowToStructByPos[card])
		if err != nil {
			return err
		}
		batch := &pgx.Batch{}
		for _, c := range cards {
			unsure := c.after(Forgot, today)
			batch.Queue(`
				UPDATE cards SET due_on = $2, stability = $3, difficulty = $4, last_reviewed_on = $5
				WHERE word_id = $1`, c.WordID, tomorrow, unsure.Stability, unsure.Difficulty, today)
		}
		return tx.SendBatch(ctx, batch).Close()
	})
	if err != nil {
		return fmt.Errorf("mark words unsure: %w", err)
	}
	return nil
}

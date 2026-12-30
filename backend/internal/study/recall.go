package study

import (
	"context"
	"fmt"
	"time"

	"github.com/jackc/pgx/v5"
)

const (
	recallDays   = 30
	upcomingDays = 7

	fewestToCompare = 10
	longGapDays     = 30
)

type Recall struct {
	Reviewed   int `json:"reviewed"`
	Remembered int `json:"remembered"`
}

type DueDay struct {
	Date  string `json:"date"`
	Count int    `json:"count"`
}

func (s *Store) recall(ctx context.Context, since, until time.Time) (Recall, error) {
	var recall Recall
	err := s.pool.QueryRow(ctx, `
		SELECT count(*), count(*) FILTER (WHERE rating <> 'forgot')
		FROM reviews WHERE reviewed_on BETWEEN $1 AND $2 AND prior_last_reviewed_on < reviewed_on`, since, until).
		Scan(&recall.Reviewed, &recall.Remembered)
	if err != nil {
		return Recall{}, fmt.Errorf("count remembered reviews: %w", err)
	}
	return recall, nil
}

type LongRecall struct {
	Words       int    `json:"words"`
	Longest     string `json:"longest"`
	LongestDays int    `json:"longestDays"`
}

func (s *Store) longRecall(ctx context.Context, days int) (LongRecall, error) {
	var long LongRecall
	err := s.pool.QueryRow(ctx, `
		WITH latest AS (
			SELECT DISTINCT ON (word_id) word_id, rating, reviewed_on - prior_last_reviewed_on AS gap
			FROM reviews WHERE prior_last_reviewed_on < reviewed_on
			ORDER BY word_id, reviewed_on DESC, reviewed_at
		), kept AS (
			SELECT word_id, gap FROM latest JOIN cards USING (word_id)
			WHERE rating <> 'forgot' AND gap >= $1 AND NOT already_known
		)
		SELECT (SELECT count(*) FROM kept), coalesce(max(headword), ''), coalesce(max(gap), 0)
		FROM (SELECT headword, gap FROM kept JOIN words ON words.id = word_id ORDER BY gap DESC, words.id LIMIT 1) longest`, days).
		Scan(&long.Words, &long.Longest, &long.LongestDays)
	if err != nil {
		return LongRecall{}, fmt.Errorf("count words recalled after a long time: %w", err)
	}
	return long, nil
}

func (s *Store) firmCount(ctx context.Context) (int, error) {
	var count int
	err := s.pool.QueryRow(ctx, `SELECT count(*) FROM cards WHERE stability >= $1`, firmStability).Scan(&count)
	if err != nil {
		return 0, fmt.Errorf("count firm words: %w", err)
	}
	return count, nil
}

type gains struct {
	learned int
	firm    int
}

func (s *Store) gainsSince(ctx context.Context, since time.Time) (gains, error) {
	var gained gains
	err := s.pool.QueryRow(ctx, `
		WITH first_reviews AS (
			SELECT DISTINCT ON (word_id) word_id, coalesce(prior_stability, 0) AS stability_before
			FROM reviews WHERE reviewed_on >= $1 ORDER BY word_id, reviewed_at
		)
		SELECT count(*) FILTER (WHERE introduced_on >= $1 AND last_reviewed_on IS NOT NULL AND NOT already_known),
		       count(*) FILTER (WHERE stability >= $2 AND stability_before < $2)
		FROM cards LEFT JOIN first_reviews USING (word_id)`, since, firmStability).Scan(&gained.learned, &gained.firm)
	if err != nil {
		return gains{}, fmt.Errorf("count recent gains: %w", err)
	}
	return gained, nil
}

type growth struct {
	learned int
	firm    int
	taught  int
	slipped int
}

func (s *Store) growthOn(ctx context.Context, day time.Time) (growth, error) {
	var grown growth
	err := s.pool.QueryRow(ctx, `
		WITH first_reviews AS (
			SELECT DISTINCT ON (lower(headword)) lower(headword) AS spelling, prior_last_reviewed_on, coalesce(prior_stability, 0) AS stability_before
			FROM reviews JOIN words ON words.id = word_id
			WHERE reviewed_on = $1 ORDER BY lower(headword), reviewed_at
		), changed AS (
			SELECT stability, stability_before, prior_last_reviewed_on IS NULL OR introduced_on = $1 AS is_new
			FROM cards JOIN words ON words.id = word_id JOIN first_reviews ON spelling = lower(headword)
			WHERE last_reviewed_on IS NOT NULL
		)
		SELECT count(*) FILTER (WHERE is_new AND stability < $2),
		       count(*) FILTER (WHERE stability >= $2 AND (is_new OR stability_before < $2)),
		       count(*) FILTER (WHERE is_new),
		       count(*) FILTER (WHERE NOT is_new AND stability < $2 AND stability_before >= $2)
		FROM changed`, day, firmStability).Scan(&grown.learned, &grown.firm, &grown.taught, &grown.slipped)
	if err != nil {
		return growth{}, fmt.Errorf("count what a day added to the book: %w", err)
	}
	setAside, err := s.slippedWithoutReviewOn(ctx, day)
	grown.slipped += setAside
	return grown, err
}

func (s *Store) slippedWithoutReviewOn(ctx context.Context, day time.Time) (int, error) {
	rows, err := s.pool.Query(ctx, `
		WITH weakened AS (
			SELECT word_id, lower(headword) AS spelling FROM cards JOIN words ON words.id = word_id
			WHERE last_reviewed_on = $1 AND stability < $2
		)
		SELECT DISTINCT ON (weakened.word_id) coalesce(prior_stability, 0), coalesce(prior_difficulty, 0), prior_last_reviewed_on, rating, reviewed_on
		FROM weakened JOIN words ON lower(headword) = spelling JOIN reviews ON reviews.word_id = words.id
		ORDER BY weakened.word_id, reviewed_at DESC`, day, firmStability)
	if err != nil {
		return 0, fmt.Errorf("list words set aside for the next day: %w", err)
	}
	slipped := 0
	var before card
	var rating Rating
	var reviewedOn time.Time
	_, err = pgx.ForEachRow(rows, []any{&before.Stability, &before.Difficulty, &before.LastReviewedOn, &rating, &reviewedOn}, func() error {
		if reviewedOn.Before(day) && before.after(rating, reviewedOn).Stability >= firmStability {
			slipped++
		}
		return nil
	})
	if err != nil {
		return 0, fmt.Errorf("read words set aside for the next day: %w", err)
	}
	return slipped, nil
}

func (s *Store) lastFirstRecall(ctx context.Context) (time.Time, error) {
	var day time.Time
	err := s.pool.QueryRow(ctx, `
		SELECT coalesce(max(first), current_date) FROM (SELECT min(reviewed_on) AS first FROM reviews GROUP BY word_id) recalled`).Scan(&day)
	if err != nil {
		return time.Time{}, fmt.Errorf("find the day the book was finished: %w", err)
	}
	return day, nil
}

type FirstWeek struct {
	Learned    int `json:"learned"`
	Reviewed   int `json:"reviewed"`
	Remembered int `json:"remembered"`
}

func (s *Store) firstWeek(ctx context.Context, today time.Time) (*FirstWeek, error) {
	var week FirstWeek
	err := s.pool.QueryRow(ctx, `
		WITH started AS (
			SELECT min(introduced_on) AS day FROM cards
		), learned AS (
			SELECT word_id FROM cards, started
			WHERE introduced_on < day + 7 AND day + 7 <= $1 AND last_reviewed_on IS NOT NULL AND NOT already_known
		), latest AS (
			SELECT DISTINCT ON (word_id) rating
			FROM reviews JOIN learned USING (word_id)
			WHERE prior_last_reviewed_on < reviewed_on
			ORDER BY word_id, reviewed_on DESC, reviewed_at
		)
		SELECT (SELECT count(*) FROM learned), count(*), count(*) FILTER (WHERE rating <> 'forgot') FROM latest`, today).
		Scan(&week.Learned, &week.Reviewed, &week.Remembered)
	if err != nil {
		return nil, fmt.Errorf("count remembered words of the first week: %w", err)
	}
	if week.Reviewed < fewestToCompare {
		return nil, nil
	}
	return &week, nil
}

type missedToday struct {
	recovered int
	stillOut  int
}

func (s *Store) missedOn(ctx context.Context, day time.Time) (missedToday, error) {
	var missed missedToday
	err := s.pool.QueryRow(ctx, `
		SELECT count(*) FILTER (WHERE last <> 'forgot'), count(*) FILTER (WHERE last = 'forgot') FROM (
			SELECT (array_agg(rating ORDER BY reviewed_at DESC))[1] AS last
			FROM reviews JOIN words ON words.id = word_id WHERE reviewed_on = $1
			GROUP BY lower(headword) HAVING bool_or(rating = 'forgot')
		) missed`, day).Scan(&missed.recovered, &missed.stillOut)
	if err != nil {
		return missedToday{}, fmt.Errorf("count words missed on a day: %w", err)
	}
	return missed, nil
}

type RecalledAgain struct {
	Asked    int `json:"asked"`
	Recalled int `json:"recalled"`
}

func (s *Store) recalledAgainOn(ctx context.Context, day time.Time) (RecalledAgain, error) {
	var again RecalledAgain
	err := s.pool.QueryRow(ctx, `
		WITH asked AS (
			SELECT DISTINCT ON (word_id) word_id, rating, prior_last_reviewed_on AS before
			FROM reviews WHERE reviewed_on = $1 ORDER BY word_id, reviewed_at
		)
		SELECT count(*), count(*) FILTER (WHERE rating <> 'forgot') FROM asked
		WHERE before < $1 AND EXISTS (
			SELECT 1 FROM reviews missed
			WHERE missed.word_id = asked.word_id AND missed.reviewed_on = before AND missed.rating = 'forgot' AND missed.prior_last_reviewed_on < before)`,
		day).Scan(&again.Asked, &again.Recalled)
	if err != nil {
		return RecalledAgain{}, fmt.Errorf("count words recalled again: %w", err)
	}
	return again, nil
}

type Overcome struct {
	Headword string `json:"headword"`
	Times    int    `json:"times"`
}

func (s *Store) overcameOn(ctx context.Context, day time.Time) ([]Overcome, error) {
	rows, err := s.pool.Query(ctx, `
		SELECT min(headword), count(DISTINCT reviewed_on) FILTER (WHERE rating = 'forgot' AND prior_last_reviewed_on < reviewed_on)
		FROM reviews JOIN words ON words.id = word_id
		WHERE word_id IN (SELECT word_id FROM reviews WHERE reviewed_on = $1 GROUP BY word_id HAVING bool_and(rating <> 'forgot'))
		GROUP BY lower(headword)
		HAVING count(DISTINCT reviewed_on) FILTER (WHERE rating = 'forgot' AND prior_last_reviewed_on < reviewed_on) >= $2
		ORDER BY 2 DESC, 1`, day, overcomeMisses)
	if err != nil {
		return nil, fmt.Errorf("list overcome words: %w", err)
	}
	return pgx.CollectRows(rows, pgx.RowToStructByPos[Overcome])
}

func (s *Store) upcoming(ctx context.Context, today time.Time, days int) ([]DueDay, error) {
	rows, err := s.pool.Query(ctx, `
		SELECT to_char($1::date + day, 'YYYY-MM-DD'), (
			SELECT count(DISTINCT lower(headword)) FROM cards JOIN words ON words.id = word_id WHERE due_on = $1::date + day OR (day = 1 AND due_on <= $1)
		)
		FROM generate_series(1, $2::int) day ORDER BY day`, today, days)
	if err != nil {
		return nil, fmt.Errorf("count upcoming reviews: %w", err)
	}
	return pgx.CollectRows(rows, pgx.RowToStructByPos[DueDay])
}

type StudiedDay struct {
	Date      string `json:"date"`
	Learned   int    `json:"learned"`
	Known     int    `json:"known"`
	Reviewed  int    `json:"reviewed"`
	Practiced int    `json:"practiced"`
	Read      int    `json:"read"`
}

type History struct {
	Today string       `json:"today"`
	Days  []StudiedDay `json:"days"`
}

func (s *Service) History(ctx context.Context) (History, error) {
	days, err := s.store.studiedDays(ctx)
	return History{Today: s.Today().Format(time.DateOnly), Days: days}, err
}

func (s *Store) studiedDays(ctx context.Context) ([]StudiedDay, error) {
	rows, err := s.pool.Query(ctx, `
		SELECT to_char(day, 'YYYY-MM-DD'), COALESCE(learned, 0), COALESCE(known, 0), COALESCE(reviewed, 0), COALESCE(practiced, 0), COALESCE(finished, 0)
		FROM (SELECT introduced_on AS day, count(*) FILTER (WHERE NOT already_known AND last_reviewed_on IS NOT NULL) AS learned, count(*) FILTER (WHERE already_known) AS known FROM cards GROUP BY day) new_words
		FULL JOIN (
			SELECT reviewed_on AS day, count(DISTINCT word_id) FILTER (WHERE prior_last_reviewed_on < reviewed_on) AS reviewed
			FROM reviews GROUP BY day
		) reviewed_words USING (day)
		FULL JOIN (
			SELECT done_on AS day, count(*) FILTER (WHERE kind = 'practice') AS practiced, count(*) FILTER (WHERE kind = 'reading') AS finished
			FROM activities GROUP BY day
		) activity_days USING (day)
		ORDER BY day`)
	if err != nil {
		return nil, fmt.Errorf("list studied days: %w", err)
	}
	return pgx.CollectRows(rows, pgx.RowToStructByPos[StudiedDay])
}

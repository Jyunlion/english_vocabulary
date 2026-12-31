package study

import (
	"cmp"
	"context"
	"errors"
	"fmt"
	"slices"
	"time"
	"unicode/utf8"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"

	"github.com/Jyunlion/english_vocabulary/backend/internal/book"
)

const backupVersion = 1
const backupReminderDays = 30

var ErrInvalidBackup = errors.New("backup is not valid")

type MissingWordsError struct {
	Count int
}

func (e MissingWordsError) Error() string {
	return fmt.Sprintf("backup has %d words that are not imported", e.Count)
}

type WordKey struct {
	Part     int    `json:"part"`
	Group    string `json:"group"`
	Affix    string `json:"affix"`
	Headword string `json:"headword"`
}

type Backup struct {
	Version         int                   `json:"version"`
	CreatedAt       time.Time             `json:"createdAt"`
	NewPerDay       int                   `json:"newPerDay"`
	ReviewsPerRound int                   `json:"reviewsPerRound"`
	TargetOn        *time.Time            `json:"targetOn,omitempty"`
	DaysPerWeek     *int                  `json:"daysPerWeek,omitempty"`
	Cards           []BackupCard          `json:"cards"`
	Readings        []BackupReading       `json:"readings"`
	LikedReadings   []string              `json:"likedReadings"`
	Articles        []book.Article        `json:"articles"`
	Notes           []BackupNote          `json:"notes"`
	Pairs           []BackupPair          `json:"pairs"`
	RememberedTerms []RememberedTerm      `json:"rememberedTerms"`
	Activities      []Activity            `json:"activities"`
	SavedWords      []SavedWord           `json:"savedWords"`
	KeptSentences   []KeptSentence        `json:"keptSentences"`
	PostponedWords  []WordKey             `json:"postponedWords"`
	ExamResults     []ExamResult          `json:"examResults"`
	UseAnswers      []BackupUseAnswer     `json:"useAnswers"`
	ReadingAnswers  []BackupReadingAnswer `json:"readingAnswers"`
}

type BackupReading struct {
	Title       string    `json:"title"`
	FinishedAt  time.Time `json:"finishedAt"`
	ReadSeconds *int      `json:"readSeconds,omitempty"`
}

type BackupCard struct {
	WordKey
	IntroducedOn   time.Time      `json:"introducedOn"`
	DueOn          time.Time      `json:"dueOn"`
	Stability      float64        `json:"stability"`
	Difficulty     float64        `json:"difficulty"`
	LastReviewedOn *time.Time     `json:"lastReviewedOn"`
	AlreadyKnown   bool           `json:"alreadyKnown"`
	WantedOn       *time.Time     `json:"wantedOn,omitempty"`
	Reviews        []BackupReview `json:"reviews"`
}

type BackupReview struct {
	ID                  uuid.UUID  `json:"id"`
	Rating              Rating     `json:"rating"`
	ReviewedOn          time.Time  `json:"reviewedOn"`
	ReviewedAt          time.Time  `json:"reviewedAt"`
	PriorDueOn          *time.Time `json:"priorDueOn"`
	PriorStability      *float64   `json:"priorStability"`
	PriorDifficulty     *float64   `json:"priorDifficulty"`
	PriorLastReviewedOn *time.Time `json:"priorLastReviewedOn"`
	IsLate              bool       `json:"isLate,omitempty"`
}

func (b Backup) validate() error {
	if b.Version != backupVersion || b.NewPerDay < 0 || b.NewPerDay > MaxNewPerDay {
		return ErrInvalidBackup
	}
	if b.ReviewsPerRound != 0 && (b.ReviewsPerRound < MinReviewsPerRound || b.ReviewsPerRound > MaxReviewsPerRound) {
		return ErrInvalidBackup
	}
	if b.DaysPerWeek != nil && (*b.DaysPerWeek < 1 || *b.DaysPerWeek > 7) {
		return ErrInvalidBackup
	}
	words := make(map[WordKey]bool, len(b.Cards))
	reviews := map[uuid.UUID]bool{}
	for _, c := range b.Cards {
		if words[c.WordKey] || c.IntroducedOn.IsZero() || c.DueOn.IsZero() || c.Stability < 0 || c.Difficulty < 0 {
			return ErrInvalidBackup
		}
		words[c.WordKey] = true
		for _, r := range c.Reviews {
			if reviews[r.ID] || !r.Rating.Valid() || r.ReviewedOn.IsZero() || r.ReviewedAt.IsZero() {
				return ErrInvalidBackup
			}
			reviews[r.ID] = true
		}
	}
	for _, reading := range b.Readings {
		if reading.Title == "" || reading.FinishedAt.IsZero() {
			return ErrInvalidBackup
		}
	}
	for _, note := range b.Notes {
		if note.Text == "" || utf8.RuneCountInString(note.Text) > maxNoteLength {
			return ErrInvalidBackup
		}
	}
	for _, pair := range b.Pairs {
		if pair.First == pair.Second {
			return ErrInvalidBackup
		}
	}
	for _, term := range b.RememberedTerms {
		if !term.valid() {
			return ErrInvalidBackup
		}
	}
	activities := map[uuid.UUID]bool{}
	for _, activity := range b.Activities {
		if !activity.valid() || activities[activity.ID] {
			return ErrInvalidBackup
		}
		activities[activity.ID] = true
	}
	savedWords := map[string]bool{}
	for _, word := range b.SavedWords {
		if !word.valid() || word.SavedAt.IsZero() || savedWords[word.Term] {
			return ErrInvalidBackup
		}
		savedWords[word.Term] = true
	}
	if !areValidKeptSentences(b.KeptSentences) {
		return ErrInvalidBackup
	}
	exams := map[uuid.UUID]bool{}
	for _, result := range b.ExamResults {
		if !result.valid() || exams[result.ID] {
			return ErrInvalidBackup
		}
		exams[result.ID] = true
	}
	uses := map[uuid.UUID]bool{}
	for _, answer := range b.UseAnswers {
		if !answer.valid() || uses[answer.ID] {
			return ErrInvalidBackup
		}
		uses[answer.ID] = true
	}
	readingAnswers := map[uuid.UUID]bool{}
	for _, answer := range b.ReadingAnswers {
		if !answer.valid() || readingAnswers[answer.ID] {
			return ErrInvalidBackup
		}
		readingAnswers[answer.ID] = true
	}
	for _, article := range b.Articles {
		if article.Validate() != nil {
			return ErrInvalidBackup
		}
	}
	return nil
}

func (s *Service) Backup(ctx context.Context) (Backup, error) {
	backup, err := s.AutomaticBackup(ctx)
	if err != nil {
		return Backup{}, err
	}
	return backup, s.store.setLastBackupOn(ctx, s.Today())
}

func (s *Service) AutomaticBackup(ctx context.Context) (Backup, error) {
	backup, err := s.store.backup(ctx)
	if err != nil {
		return Backup{}, err
	}
	backup.Version, backup.CreatedAt = backupVersion, s.now().UTC()
	return backup, nil
}

func (s *Service) Restore(ctx context.Context, backup Backup) (missingReadings int, err error) {
	if err := backup.validate(); err != nil {
		return 0, err
	}
	missingReadings, err = s.store.restore(ctx, backup, s.Today())
	if err != nil {
		return 0, err
	}
	return missingReadings, s.store.setLastBackupOn(ctx, s.Today())
}

func (s *Store) backup(ctx context.Context) (Backup, error) {
	backup := Backup{Cards: []BackupCard{}}
	snapshot := pgx.TxOptions{IsoLevel: pgx.RepeatableRead, AccessMode: pgx.ReadOnly}
	err := pgx.BeginTxFunc(ctx, s.pool, snapshot, func(tx pgx.Tx) error {
		if err := tx.QueryRow(ctx, `SELECT new_per_day, reviews_per_round, target_on, days_per_week FROM study_settings`).Scan(&backup.NewPerDay, &backup.ReviewsPerRound, &backup.TargetOn, &backup.DaysPerWeek); err != nil {
			return err
		}
		positions := map[int64]int{}
		rows, err := tx.Query(ctx, `
			SELECT c.word_id, s.part, s.group_title, s.affix, w.headword,
			       c.introduced_on, c.due_on, c.stability, c.difficulty, c.last_reviewed_on, c.already_known, c.wanted_on
			FROM cards c JOIN words w ON w.id = c.word_id JOIN sections s ON s.id = w.section_id
			ORDER BY c.introduced_on, c.word_id`)
		if err != nil {
			return err
		}
		var wordID int64
		var c BackupCard
		_, err = pgx.ForEachRow(rows, []any{&wordID, &c.Part, &c.Group, &c.Affix, &c.Headword,
			&c.IntroducedOn, &c.DueOn, &c.Stability, &c.Difficulty, &c.LastReviewedOn, &c.AlreadyKnown, &c.WantedOn}, func() error {
			positions[wordID] = len(backup.Cards)
			c.Reviews = []BackupReview{}
			backup.Cards = append(backup.Cards, c)
			return nil
		})
		if err != nil {
			return err
		}
		rows, err = tx.Query(ctx, `
			SELECT word_id, id, rating, reviewed_on, reviewed_at,
			       prior_due_on, prior_stability, prior_difficulty, prior_last_reviewed_on, is_late
			FROM reviews ORDER BY reviewed_at, id`)
		if err != nil {
			return err
		}
		var r BackupReview
		_, err = pgx.ForEachRow(rows, []any{&wordID, &r.ID, &r.Rating, &r.ReviewedOn, &r.ReviewedAt,
			&r.PriorDueOn, &r.PriorStability, &r.PriorDifficulty, &r.PriorLastReviewedOn, &r.IsLate}, func() error {
			card := &backup.Cards[positions[wordID]]
			card.Reviews = append(card.Reviews, r)
			return nil
		})
		if err != nil {
			return err
		}
		rows, err = tx.Query(ctx, `SELECT title, finished_at, read_seconds FROM readings WHERE finished_at IS NOT NULL ORDER BY finished_at, id`)
		if err != nil {
			return err
		}
		backup.Readings, err = pgx.CollectRows(rows, pgx.RowToStructByPos[BackupReading])
		if err != nil {
			return err
		}
		rows, err = tx.Query(ctx, `SELECT title FROM readings WHERE liked_at IS NOT NULL ORDER BY liked_at, id`)
		if err != nil {
			return err
		}
		backup.LikedReadings, err = pgx.CollectRows(rows, pgx.RowTo[string])
		if err != nil {
			return err
		}
		rows, err = tx.Query(ctx, `
			SELECT title, (SELECT string_agg(paragraph->>'text', E'\n' ORDER BY position)
			               FROM jsonb_array_elements(paragraphs) WITH ORDINALITY list(paragraph, position))
			FROM readings WHERE is_own ORDER BY id`)
		if err != nil {
			return err
		}
		backup.Articles, err = pgx.CollectRows(rows, pgx.RowToStructByPos[book.Article])
		if err != nil {
			return err
		}
		if backup.Notes, err = backupNotes(ctx, tx); err != nil {
			return err
		}
		if backup.Pairs, err = backupPairs(ctx, tx); err != nil {
			return err
		}
		if backup.RememberedTerms, err = backupTerms(ctx, tx); err != nil {
			return err
		}
		if backup.Activities, err = backupActivities(ctx, tx); err != nil {
			return err
		}
		if backup.SavedWords, err = backupSavedWords(ctx, tx); err != nil {
			return err
		}
		if backup.KeptSentences, err = backupKeptSentences(ctx, tx); err != nil {
			return err
		}
		if backup.PostponedWords, err = backupPostponed(ctx, tx); err != nil {
			return err
		}
		if backup.ExamResults, err = backupExamResults(ctx, tx); err != nil {
			return err
		}
		if backup.UseAnswers, err = backupUseAnswers(ctx, tx); err != nil {
			return err
		}
		backup.ReadingAnswers, err = backupReadingAnswers(ctx, tx)
		return err
	})
	if err != nil {
		return Backup{}, fmt.Errorf("create backup: %w", err)
	}
	return backup, nil
}

func (s *Store) lastBackupOn(ctx context.Context) (*time.Time, error) {
	var day *time.Time
	if err := s.pool.QueryRow(ctx, `SELECT last_backup_on FROM study_settings`).Scan(&day); err != nil {
		return nil, fmt.Errorf("read last backup day: %w", err)
	}
	return day, nil
}

func (s *Store) setLastBackupOn(ctx context.Context, day time.Time) error {
	if _, err := s.pool.Exec(ctx, `UPDATE study_settings SET last_backup_on = $1`, day); err != nil {
		return fmt.Errorf("save last backup day: %w", err)
	}
	return nil
}

func (s *Store) restore(ctx context.Context, backup Backup, today time.Time) (missingReadings int, err error) {
	err = pgx.BeginFunc(ctx, s.pool, func(tx pgx.Tx) error {
		if _, err := tx.Exec(ctx, `LOCK TABLE cards, reviews IN EXCLUSIVE MODE`); err != nil {
			return err
		}
		wordIDs, err := wordIDsByKey(ctx, tx)
		if err != nil {
			return err
		}
		cards := make([][]any, 0, len(backup.Cards))
		var reviews [][]any
		missing := 0
		for _, c := range backup.Cards {
			id, found := wordIDs[c.WordKey]
			if !found {
				missing++
				continue
			}
			cards = append(cards, []any{id, c.IntroducedOn, c.DueOn, c.Stability, c.Difficulty, c.LastReviewedOn, c.AlreadyKnown, c.WantedOn})
			for _, r := range c.Reviews {
				reviews = append(reviews, []any{r.ID, id, string(r.Rating), r.ReviewedOn, r.ReviewedAt,
					r.PriorDueOn, r.PriorStability, r.PriorDifficulty, r.PriorLastReviewedOn, r.IsLate})
			}
		}
		if missing > 0 {
			return MissingWordsError{Count: missing}
		}
		for _, clear := range []string{`DELETE FROM reviews`, `DELETE FROM cards`} {
			if _, err := tx.Exec(ctx, clear); err != nil {
				return err
			}
		}
		_, err = tx.CopyFrom(ctx, pgx.Identifier{"cards"},
			[]string{"word_id", "introduced_on", "due_on", "stability", "difficulty", "last_reviewed_on", "already_known", "wanted_on"},
			pgx.CopyFromRows(cards))
		if err != nil {
			return err
		}
		_, err = tx.CopyFrom(ctx, pgx.Identifier{"reviews"},
			[]string{"id", "word_id", "rating", "reviewed_on", "reviewed_at",
				"prior_due_on", "prior_stability", "prior_difficulty", "prior_last_reviewed_on", "is_late"},
			pgx.CopyFromRows(reviews))
		if err != nil {
			return err
		}
		if err := restoreNotes(ctx, tx, backup.Notes, wordIDs); err != nil {
			return err
		}
		if err := restorePairs(ctx, tx, backup.Pairs, wordIDs); err != nil {
			return err
		}
		if err := restoreTerms(ctx, tx, backup.RememberedTerms); err != nil {
			return err
		}
		if err := restoreActivities(ctx, tx, backup.Activities); err != nil {
			return err
		}
		if err := restoreSavedWords(ctx, tx, backup.SavedWords); err != nil {
			return err
		}
		if err := restoreKeptSentences(ctx, tx, backup.KeptSentences); err != nil {
			return err
		}
		if err := restorePostponed(ctx, tx, backup.PostponedWords, wordIDs); err != nil {
			return err
		}
		if err := restoreExamResults(ctx, tx, backup.ExamResults); err != nil {
			return err
		}
		if err := restoreUseAnswers(ctx, tx, backup.UseAnswers, wordIDs); err != nil {
			return err
		}
		if err := replaceArticles(ctx, tx, backup.Articles); err != nil {
			return err
		}
		if missingReadings, err = countMissing(ctx, tx, backup.readingTitles()); err != nil {
			return err
		}
		if err := restoreReadingAnswers(ctx, tx, backup.ReadingAnswers); err != nil {
			return err
		}
		if _, err := tx.Exec(ctx, `
			UPDATE readings SET finished_at = NULL, read_seconds = NULL,
			       liked_at = CASE WHEN $1 THEN liked_at END`, backup.LikedReadings == nil); err != nil {
			return err
		}
		finished := &pgx.Batch{}
		for _, reading := range backup.Readings {
			finished.Queue(`UPDATE readings SET finished_at = $2, read_seconds = $3 WHERE title = $1`, reading.Title, reading.FinishedAt, reading.ReadSeconds)
		}
		for order, title := range backup.LikedReadings {
			finished.Queue(`UPDATE readings SET liked_at = $2 WHERE title = $1`, title, backup.CreatedAt.Add(time.Duration(order)*time.Millisecond))
		}
		if err := tx.SendBatch(ctx, finished).Close(); err != nil {
			return err
		}
		_, err = tx.Exec(ctx, `
			UPDATE study_settings SET new_per_day = $1, reviews_per_round = $2, target_on = coalesce($3, target_on), days_per_week = coalesce($4, days_per_week),
				extra_words = 0, kept_amounts_on = NULL, amounts_changed_on = CASE WHEN amounts_changed_on > $5 THEN $5 ELSE amounts_changed_on END`,
			backup.NewPerDay, cmp.Or(backup.ReviewsPerRound, defaultReviewsPerRound), backup.TargetOn, backup.DaysPerWeek, today)
		return err
	})
	if err != nil {
		return 0, fmt.Errorf("restore backup: %w", err)
	}
	return missingReadings, nil
}

func (b Backup) readingTitles() []string {
	titles := slices.Clone(b.LikedReadings)
	for _, reading := range b.Readings {
		titles = append(titles, reading.Title)
	}
	for _, answer := range b.ReadingAnswers {
		titles = append(titles, answer.Title)
	}
	return titles
}

func countMissing(ctx context.Context, tx pgx.Tx, titles []string) (int, error) {
	var missing int
	err := tx.QueryRow(ctx, `
		SELECT count(DISTINCT wanted) FROM unnest($1::text[]) wanted
		WHERE wanted NOT IN (SELECT title FROM readings)`, titles).Scan(&missing)
	return missing, err
}

func replaceArticles(ctx context.Context, tx pgx.Tx, articles []book.Article) error {
	if articles == nil {
		return nil
	}
	if _, err := tx.Exec(ctx, `DELETE FROM readings WHERE is_own`); err != nil {
		return err
	}
	for _, article := range articles {
		if _, err := book.AddArticle(ctx, tx, article); err != nil && !errors.Is(err, book.ErrTitleTaken) {
			return err
		}
	}
	return nil
}

func wordIDsByKey(ctx context.Context, tx pgx.Tx) (map[WordKey]int64, error) {
	rows, err := tx.Query(ctx, `
		SELECT w.id, s.part, s.group_title, s.affix, w.headword
		FROM words w JOIN sections s ON s.id = w.section_id`)
	if err != nil {
		return nil, err
	}
	ids := map[WordKey]int64{}
	var id int64
	var key WordKey
	_, err = pgx.ForEachRow(rows, []any{&id, &key.Part, &key.Group, &key.Affix, &key.Headword}, func() error {
		ids[key] = id
		return nil
	})
	return ids, err
}

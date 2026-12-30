package study_test

import (
	"context"
	"errors"
	"fmt"
	"maps"
	"reflect"
	"slices"
	"strings"
	"testing"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/Jyunlion/english_vocabulary/backend/internal/book"
	"github.com/Jyunlion/english_vocabulary/backend/internal/book/booktest"
	"github.com/Jyunlion/english_vocabulary/backend/internal/postgres/postgrestest"
	"github.com/Jyunlion/english_vocabulary/backend/internal/study"
)

type fixture struct {
	t       *testing.T
	pool    *pgxpool.Pool
	service *study.Service
	now     time.Time
}

func newFixture(t *testing.T, words int) *fixture {
	t.Helper()
	f := &fixture{t: t, pool: postgrestest.New(t), now: time.Date(2026, 3, 10, 12, 0, 0, 0, time.UTC)}
	names := make([]string, words)
	for i := range names {
		names[i] = fmt.Sprintf("word%03d", i)
	}
	store := book.NewStore(f.pool)
	if err := store.Import(context.Background(), booktest.File(names...)); err != nil {
		t.Fatal(err)
	}
	f.service = study.NewService(study.NewStore(f.pool), store, time.UTC, func() time.Time { return f.now })
	if err := f.service.SetReviewsPerRound(context.Background(), 30); err != nil {
		t.Fatal(err)
	}
	return f
}

func (f *fixture) queue() []study.QueueItem {
	f.t.Helper()
	return f.fullQueue().Items
}

func (f *fixture) queuedReviews() []study.QueueItem {
	f.t.Helper()
	return slices.DeleteFunc(f.queue(), func(item study.QueueItem) bool { return item.Mode != "review" })
}

func (f *fixture) queuedModes() string {
	f.t.Helper()
	var modes strings.Builder
	for _, item := range f.queue() {
		modes.WriteString(item.Mode[:1])
	}
	return modes.String()
}

func (f *fixture) fullQueue() study.Queue {
	f.t.Helper()
	queue, err := f.service.Queue(context.Background())
	if err != nil {
		f.t.Fatal(err)
	}
	return queue
}

func (f *fixture) summary() study.Summary {
	f.t.Helper()
	summary, err := f.service.Summary(context.Background())
	if err != nil {
		f.t.Fatal(err)
	}
	return summary
}

func (f *fixture) introduce(id int64) {
	f.t.Helper()
	if err := f.service.Introduce(context.Background(), id); err != nil {
		f.t.Fatal(err)
	}
}

func (f *fixture) review(id int64, rating study.Rating) study.Reviewed {
	f.t.Helper()
	reviewed, err := f.service.Review(context.Background(), id, uuid.New(), rating)
	if err != nil {
		f.t.Fatal(err)
	}
	return reviewed
}

func (f *fixture) card(id int64) string {
	f.t.Helper()
	var card string
	if err := f.pool.QueryRow(context.Background(), `SELECT cards::text FROM cards WHERE word_id = $1`, id).Scan(&card); err != nil {
		f.t.Fatal(err)
	}
	return card
}

func TestNewWordsFollowBookOrderAndDailyLimit(t *testing.T) {
	f := newFixture(t, 15)
	items := f.queue()
	if len(items) != 10 || items[0].Mode != "learn" || items[0].Word.Headword != "word000" || items[9].Word.Headword != "word009" {
		t.Fatalf("got %d items starting with %+v", len(items), items[0])
	}
	for _, item := range items {
		f.introduce(item.Word.ID)
		f.review(item.Word.ID, study.Recalled)
	}
	if rest := f.queue(); len(rest) != 0 {
		t.Fatalf("%d items left after the daily limit", len(rest))
	}
	f.now = f.now.AddDate(0, 0, 1)
	next := f.queue()
	if len(next) != 5 || next[0].Word.Headword != "word010" {
		t.Fatalf("next day has %d items", len(next))
	}
}

func TestOnlyTheFirstNewWordOfAnAffixIntroducesIt(t *testing.T) {
	f := newFixture(t, 3)
	items := f.queue()
	if got := items[0].Introduction; got == nil || got.WordCount != 3 || items[1].Introduction != nil {
		t.Fatalf("got %+v", items)
	}
	f.introduce(items[0].Word.ID)
	for _, item := range f.queue() {
		if item.Introduction != nil {
			t.Fatalf("introduced again by %+v", item)
		}
	}
}

func TestExtraWordsAddFiveBeyondTheDailyLimitForToday(t *testing.T) {
	f := newFixture(t, 30)
	addExtra := func() {
		t.Helper()
		if err := f.service.AddExtraWords(context.Background(), 5); err != nil {
			t.Fatal(err)
		}
	}
	learnQueued := func(want int) {
		t.Helper()
		got := 0
		for _, item := range f.queue() {
			if item.Mode == "learn" {
				f.introduce(item.Word.ID)
				f.review(item.Word.ID, study.Recalled)
				got++
			}
		}
		if got != want {
			t.Fatalf("got %d new words, want %d", got, want)
		}
	}
	learnQueued(10)
	learnQueued(0)
	addExtra()
	addExtra()
	if got := f.summary(); got.NewInRound != 5 || got.NotIntroduced != 20 || !got.ExtraRound {
		t.Fatalf("got %+v", got)
	}
	learnQueued(5)
	addExtra()
	learnQueued(5)
	f.now = f.now.AddDate(0, 0, 1)
	learnQueued(10)
}

func TestIntroducedWordWaitsForRecall(t *testing.T) {
	f := newFixture(t, 1)
	id := f.queue()[0].Word.ID
	f.introduce(id)
	f.introduce(id)
	items := f.queue()
	if len(items) != 1 || items[0].Mode != "review" {
		t.Fatalf("got %+v", items)
	}
	if s := f.summary(); s.ToRecall != 1 || s.LearnedCount != 0 || s.Streak != 1 {
		t.Fatalf("got %+v", s)
	}
	f.review(id, study.Forgot)
	if items := f.queue(); len(items) != 1 {
		t.Fatal("forgotten word left today's queue")
	}
	f.review(id, study.Recalled)
	if s := f.summary(); s.LearnedCount != 1 || s.ReviewedToday != 1 || s.IntroducedToday != 1 {
		t.Fatalf("got %+v", s)
	}
}

func TestNextReviewMatchesWhatEachRatingSchedules(t *testing.T) {
	f := newFixture(t, 3)
	items := f.queue()
	f.introduce(items[0].Word.ID)
	f.introduce(items[1].Word.ID)
	dueIn := func(days int) string {
		return f.service.Today().AddDate(0, 0, days).Format(time.DateOnly)
	}
	for _, item := range append(items, f.queue()...) {
		if item.Next != items[0].Next || item.Next.Recalled < 1 || item.Next.Easy <= item.Next.Recalled {
			t.Fatalf("got %+v", item.Next)
		}
	}
	if got := f.review(items[0].Word.ID, study.Easy); got.DueOn != dueIn(items[0].Next.Easy) {
		t.Fatalf("easy: got %s, offered %d days", got.DueOn, items[0].Next.Easy)
	}
	forgotten := f.review(items[1].Word.ID, study.Forgot)
	if forgotten.DueOn != dueIn(0) {
		t.Fatalf("forgot: got %s", forgotten.DueOn)
	}
	if got := f.review(items[1].Word.ID, study.Recalled); got.DueOn != dueIn(forgotten.Next.Recalled) {
		t.Fatalf("recalled after forgetting: got %s, offered %d days", got.DueOn, forgotten.Next.Recalled)
	}
}

func TestRepeatedReviewCountsOnce(t *testing.T) {
	f := newFixture(t, 1)
	id := f.queue()[0].Word.ID
	f.introduce(id)
	reviewID := uuid.New()
	first, err := f.service.Review(context.Background(), id, reviewID, study.Recalled)
	if err != nil {
		t.Fatal(err)
	}
	second, err := f.service.Review(context.Background(), id, reviewID, study.Recalled)
	if err != nil || first != second {
		t.Fatalf("retry returned %v, %v; want %v", second, err, first)
	}
	if _, err := f.service.Review(context.Background(), id, uuid.New(), study.Recalled); !errors.Is(err, study.ErrNotDue) {
		t.Fatalf("got %v", err)
	}
}

func TestUndoRestoresTheCardBeforeTheReview(t *testing.T) {
	f := newFixture(t, 1)
	ctx := context.Background()
	id := f.queue()[0].Word.ID
	f.introduce(id)
	f.review(id, study.Recalled)
	f.now = f.now.AddDate(0, 0, 30)
	before := f.card(id)
	mistaken, corrected := uuid.New(), uuid.New()
	if _, err := f.service.Review(ctx, id, mistaken, study.Easy); err != nil {
		t.Fatal(err)
	}
	for range 2 {
		if err := f.service.UndoReview(ctx, id, mistaken); err != nil {
			t.Fatal(err)
		}
	}
	if after := f.card(id); after != before {
		t.Fatalf("got %s, want %s", after, before)
	}
	if s := f.summary(); s.ReviewsDue != 1 || s.ReviewedToday != 0 {
		t.Fatalf("got %+v", s)
	}
	if _, err := f.service.Review(ctx, id, corrected, study.Forgot); err != nil {
		t.Fatal(err)
	}
	f.review(id, study.Recalled)
	if err := f.service.UndoReview(ctx, id, corrected); !errors.Is(err, study.ErrNotUndoable) {
		t.Fatalf("undoing an older review: %v", err)
	}
}

func TestUndoFirstRecallLeavesTheWordWaiting(t *testing.T) {
	f := newFixture(t, 1)
	id := f.queue()[0].Word.ID
	f.introduce(id)
	reviewID := uuid.New()
	if _, err := f.service.Review(context.Background(), id, reviewID, study.Recalled); err != nil {
		t.Fatal(err)
	}
	if err := f.service.UndoReview(context.Background(), id, reviewID); err != nil {
		t.Fatal(err)
	}
	if s := f.summary(); s.ToRecall != 1 || s.LearnedCount != 0 {
		t.Fatalf("got %+v", s)
	}
}

func TestUnknownWord(t *testing.T) {
	f := newFixture(t, 1)
	if err := f.service.Introduce(context.Background(), 9999); !errors.Is(err, study.ErrNotFound) {
		t.Fatalf("introduce: %v", err)
	}
	if _, err := f.service.Review(context.Background(), 9999, uuid.New(), study.Recalled); !errors.Is(err, study.ErrNotFound) {
		t.Fatalf("review: %v", err)
	}
}

func TestBacklogIsSplitIntoRoundsWithAFewNewWords(t *testing.T) {
	f := newFixture(t, 260)
	_, err := f.pool.Exec(context.Background(), `
		INSERT INTO cards (word_id, introduced_on, due_on, stability, difficulty, last_reviewed_on)
		SELECT id, '2026-02-01', '2026-02-10', ordinal + 1, 5, '2026-02-01' FROM words WHERE ordinal < 151`)
	if err != nil {
		t.Fatal(err)
	}
	summary := f.summary()
	if !summary.ExtraWordsPaused || summary.ReviewsDue != 151 || summary.ReviewsInRound != 30 || summary.NewInRound != 3 {
		t.Fatalf("got %+v", summary)
	}
	items := f.queue()
	if len(items) != 33 || items[0].Word.Headword != "word000" {
		t.Fatalf("got %d items, first %s", len(items), items[0].Word.Headword)
	}
	f.review(items[0].Word.ID, study.Recalled)
	if summary := f.summary(); !summary.ExtraWordsPaused || summary.NewInRound != 3 || summary.ReviewsInRound != 29 {
		t.Fatalf("got %+v", summary)
	}
}

func TestLeavingInTheMiddleOfARoundDoesNotRefillIt(t *testing.T) {
	f := newFixture(t, 40)
	_, err := f.pool.Exec(context.Background(), `
		INSERT INTO cards (word_id, introduced_on, due_on, stability, difficulty, last_reviewed_on)
		SELECT id, '2026-02-01', '2026-02-10', 3, 5, '2026-02-01' FROM words WHERE ordinal < 35`)
	if err != nil {
		t.Fatal(err)
	}
	for i, item := range f.queuedReviews()[:12] {
		if i < 2 {
			f.review(item.Word.ID, study.Forgot)
		} else {
			f.review(item.Word.ID, study.Recalled)
		}
	}
	if got := f.summary(); got.ReviewsInRound != 20 || got.ReviewsDue != 25 {
		t.Fatalf("got %+v", got)
	}
	for _, item := range f.queue() {
		if item.Mode == "review" {
			f.review(item.Word.ID, study.Recalled)
		}
	}
	if got := f.summary(); got.ReviewsInRound != 0 || got.ReviewsDue != 5 {
		t.Fatalf("reviews finished: got %+v", got)
	}
}

func TestNewWordsComeBetweenReviewsSoAShortDayStillHasSome(t *testing.T) {
	f := newFixture(t, 50)
	_, err := f.pool.Exec(context.Background(), `
		INSERT INTO cards (word_id, introduced_on, due_on, stability, difficulty, last_reviewed_on)
		SELECT id, '2026-02-01', '2026-02-10', 3, 5, '2026-02-01' FROM words WHERE ordinal < 25`)
	if err != nil {
		t.Fatal(err)
	}
	ten := strings.Repeat("r", 10)
	if got := f.queuedModes(); got != ten+"lll"+ten+"lll"+"rrrrr"+"llll" {
		t.Fatalf("got %s", got)
	}
	items := f.queue()
	for _, item := range items[:10] {
		f.review(item.Word.ID, study.Recalled)
	}
	f.introduce(items[10].Word.ID)
	if got := f.queuedModes(); got != "ll"+ten+"lll"+"rrrrr"+"llll"+"r" {
		t.Fatalf("after leaving in the middle: got %s", got)
	}
}

func TestReviewsAreNotRefilledUntilTheNewWordsOfTheRoundAreDone(t *testing.T) {
	f := newFixture(t, 40)
	_, err := f.pool.Exec(context.Background(), `
		INSERT INTO cards (word_id, introduced_on, due_on, stability, difficulty, last_reviewed_on)
		SELECT id, '2026-02-01', '2026-02-10', 3, 5, '2026-02-01' FROM words WHERE ordinal < 38`)
	if err != nil {
		t.Fatal(err)
	}
	newWords := []int64{}
	for _, item := range f.queue() {
		if item.Mode == "review" {
			f.review(item.Word.ID, study.Recalled)
		} else {
			newWords = append(newWords, item.Word.ID)
		}
	}
	f.introduce(newWords[0])
	if got := f.summary(); got.ReviewsInRound != 0 || got.NewInRound != 1 || got.ToRecall != 1 || got.ReviewsDue != 8 || got.RoundFinished {
		t.Fatalf("after leaving: got %+v", got)
	}
	if items := f.queue(); len(items) != 2 {
		t.Fatalf("got %d items", len(items))
	}
	f.introduce(newWords[1])
	for _, id := range newWords {
		f.review(id, study.Recalled)
	}
	if got := f.summary(); got.ReviewsInRound != 8 || !got.RoundFinished || got.ExtraRound {
		t.Fatalf("next round: got %+v", got)
	}
	f.review(f.queue()[0].Word.ID, study.Recalled)
	if got := f.summary(); got.ReviewsInRound != 7 || got.RoundFinished || !got.ExtraRound {
		t.Fatalf("next round left halfway: got %+v", got)
	}
}

func TestWordsNotYetRecalledTakeThePlaceOfNewWordsTheNextDay(t *testing.T) {
	f := newFixture(t, 40)
	for _, item := range f.queue()[:7] {
		f.introduce(item.Word.ID)
	}
	f.now = f.now.AddDate(0, 0, 1)
	if got := f.summary(); got.ToRecall != 7 || got.NewInRound != 3 {
		t.Fatalf("got %+v", got)
	}
	opening := f.fullQueue()
	seen := 0
	for _, item := range opening.Items {
		if item.Seen == "earlier" {
			seen++
		}
	}
	if seen != 7 || opening.MetBeforeToday != 0 {
		t.Fatalf("%d words are marked as seen earlier, %d as already recalled", seen, opening.MetBeforeToday)
	}
	for _, item := range opening.Items {
		if item.Mode == "learn" {
			f.introduce(item.Word.ID)
		}
		f.review(item.Word.ID, study.Forgot)
		f.review(item.Word.ID, study.Recalled)
	}
	if got := f.summary(); got.ToRecall != 0 || got.NewInRound != 0 || got.CarriedOverToday != 7 {
		t.Fatalf("new words came back after the recall: %+v", got)
	}
	if got := f.fullQueue(); got.LearnedToday+got.MetBeforeToday != 10 || f.summary().TaughtToday != 10 {
		t.Fatalf("%d learned and %d met before, %d fewer words left in the book", got.LearnedToday, got.MetBeforeToday, f.summary().TaughtToday)
	}
	if err := f.service.AddExtraWords(context.Background(), 5); err != nil {
		t.Fatal(err)
	}
	if got := f.summary(); got.NewInRound != 5 {
		t.Fatalf("got %+v", got)
	}
}

func TestExtraWordsCanBeDropped(t *testing.T) {
	ctx := context.Background()
	f := newFixture(t, 40)
	learnAll := func() {
		for _, item := range f.queue() {
			f.introduce(item.Word.ID)
			f.review(item.Word.ID, study.Recalled)
		}
	}
	addExtra := func() {
		if err := f.service.AddExtraWords(ctx, 5); err != nil {
			t.Fatal(err)
		}
	}
	learnAll()
	addExtra()
	learnAll()
	addExtra()
	if got := f.summary(); got.NewInRound != 5 || !got.ExtraRound {
		t.Fatalf("got %+v", got)
	}
	if err := f.service.DropExtraWords(ctx); err != nil {
		t.Fatal(err)
	}
	if got := f.summary(); got.NewInRound != 0 || got.ExtraRound || got.IntroducedToday != 15 {
		t.Fatalf("got %+v", got)
	}
	addExtra()
	if got := f.summary(); got.NewInRound != 5 {
		t.Fatalf("got %+v", got)
	}
}

func TestExtraWordsLeftHalfwayStayAnExtraRound(t *testing.T) {
	f := newFixture(t, 30)
	for _, item := range f.queue() {
		f.introduce(item.Word.ID)
		if f.summary().ExtraRound {
			t.Fatal("the words of the day count as extra")
		}
	}
	for _, item := range f.queue() {
		f.review(item.Word.ID, study.Recalled)
	}
	if f.summary().ExtraRound {
		t.Fatal("a finished day has an extra round left")
	}
	if err := f.service.AddExtraWords(context.Background(), 5); err != nil {
		t.Fatal(err)
	}
	f.introduce(f.queue()[0].Word.ID)
	if got := f.summary(); !got.ExtraRound || got.ToRecall != 1 || got.NewInRound != 4 {
		t.Fatalf("got %+v", got)
	}
	f.now = f.now.AddDate(0, 0, 1)
	if f.summary().ExtraRound {
		t.Fatal("the next day starts as an extra round")
	}
}

func TestTomorrowQueueMatchesTheNextDay(t *testing.T) {
	f := newFixture(t, 30)
	for _, item := range f.queue() {
		f.introduce(item.Word.ID)
		f.review(item.Word.ID, study.Recalled)
	}
	tomorrow, err := f.service.TomorrowQueue(context.Background())
	if err != nil {
		t.Fatal(err)
	}
	f.now = f.now.AddDate(0, 0, 1)
	if next := f.fullQueue(); len(next.Items) == 0 || !reflect.DeepEqual(tomorrow, next) {
		t.Fatalf("tomorrow = %+v, next day = %+v", tomorrow, next)
	}
}

func TestSectionProgress(t *testing.T) {
	f := newFixture(t, 3)
	_, err := f.pool.Exec(context.Background(), `
		INSERT INTO cards (word_id, introduced_on, due_on, stability, difficulty, last_reviewed_on)
		SELECT id, '2026-02-01', '2026-04-01', CASE ordinal WHEN 0 THEN 30 ELSE 2 END, 5, '2026-02-01'
		FROM words WHERE ordinal < 2`)
	if err != nil {
		t.Fatal(err)
	}
	sections, err := f.service.Sections(context.Background())
	if err != nil {
		t.Fatal(err)
	}
	if got := sections[0]; got.WordCount != 3 || got.LearnedCount != 2 || got.FirmCount != 1 {
		t.Fatalf("got %+v", got)
	}
	detail, err := f.service.Section(context.Background(), sections[0].ID)
	if err != nil {
		t.Fatal(err)
	}
	for i, want := range []string{"firm", "learning", "new"} {
		if detail.Words[i].Status != want {
			t.Errorf("word %d: got %s, want %s", i, detail.Words[i].Status, want)
		}
	}
}

func TestQueueCountsWhatWasDoneBeforeAnInterruption(t *testing.T) {
	f := newFixture(t, 5)
	ids := f.queue()
	for _, item := range ids[:3] {
		f.introduce(item.Word.ID)
	}
	f.review(ids[0].Word.ID, study.Recalled)
	f.review(ids[1].Word.ID, study.Forgot)
	queue := f.fullQueue()
	if queue.LearnedToday != 3 || queue.RecalledToday != 1 || len(queue.Items) != 4 {
		t.Fatalf("learned %d, recalled %d, %d left", queue.LearnedToday, queue.RecalledToday, len(queue.Items))
	}
	f.now = f.now.AddDate(0, 0, 1)
	if queue := f.fullQueue(); queue.LearnedToday != 0 || queue.RecalledToday != 0 {
		t.Fatalf("counted %+v on the next day", queue)
	}
}

func TestSummaryNamesThePagesOfTodaysWords(t *testing.T) {
	f := newFixture(t, 3)
	if got := f.summary(); !slices.Equal(got.NewPages, []int{1, 2, 3}) || len(got.PagesToday) != 0 {
		t.Fatalf("got %v and %v before starting", got.NewPages, got.PagesToday)
	}
	items := f.queue()
	f.introduce(items[0].Word.ID)
	f.introduce(items[1].Word.ID)
	if got := f.summary(); !slices.Equal(got.NewPages, []int{3}) || !slices.Equal(got.PagesToday, []int{1, 2}) {
		t.Fatalf("got %v and %v after two words", got.NewPages, got.PagesToday)
	}
	f.now = f.now.AddDate(0, 0, 1)
	if got := f.summary().PagesToday; got == nil || len(got) != 0 {
		t.Fatalf("got %v on the next day", got)
	}
}

func TestLearnedThroughPageStopsBeforeTheFirstUnlearnedWord(t *testing.T) {
	f := newFixture(t, 3)
	items := f.queue()
	for _, item := range items {
		f.introduce(item.Word.ID)
	}
	f.review(items[0].Word.ID, study.Recalled)
	f.review(items[2].Word.ID, study.Recalled)
	if got := f.summary().LearnedThroughPage; got != 1 {
		t.Fatalf("got %d", got)
	}
	f.review(items[1].Word.ID, study.Recalled)
	if got := f.summary().LearnedThroughPage; got != 3 {
		t.Fatalf("got %d", got)
	}
}

func TestASectionIsFinishedOnTheDayItsLastWordIsRecalled(t *testing.T) {
	f := newFixture(t, 2)
	items := f.queue()
	for _, item := range items {
		f.introduce(item.Word.ID)
	}
	f.review(items[0].Word.ID, study.Recalled)
	if got := f.summary().SectionsFinished; len(got) != 0 {
		t.Fatalf("got %v with a word left", got)
	}
	f.review(items[1].Word.ID, study.Recalled)
	if got := f.summary().SectionsFinished; !slices.Equal(got, []string{"test-"}) {
		t.Fatalf("got %v", got)
	}
	f.now = f.now.AddDate(0, 0, 1)
	if got := f.summary().SectionsFinished; len(got) != 0 {
		t.Fatalf("got %v a day later", got)
	}
}

func TestSummaryTellsWhenStudyStartedAndHowMuchIsFirm(t *testing.T) {
	f := newFixture(t, 1)
	if summary := f.summary(); summary.StartedOn != "" || summary.ActiveDayCount != 0 {
		t.Fatalf("got %+v before the first word", summary)
	}
	id := f.queue()[0].Word.ID
	f.introduce(id)
	f.review(id, study.Recalled)
	if summary := f.summary(); summary.FirmCount != 0 || summary.ActiveLately != 0 {
		t.Fatalf("got %+v after one review", summary)
	}
	f.now = f.now.AddDate(0, 0, 56)
	if got := f.summary(); got.ActiveLately != 1 || got.LatelyDays != 56 {
		t.Fatalf("got %d of the last %d days", got.ActiveLately, got.LatelyDays)
	}
	f.now = f.now.AddDate(0, 0, 1)
	if got := f.summary(); got.ActiveLately != 0 || got.LatelyDays != 56 {
		t.Fatalf("got %d of the last %d days", got.ActiveLately, got.LatelyDays)
	}
	f.now = f.now.AddDate(0, 0, 31)
	f.review(id, study.Easy)
	summary := f.summary()
	if summary.StartedOn != "2026-03-10" || summary.ActiveDayCount != 2 || summary.FirmCount != 1 || summary.LearnedCount != summary.WordCount {
		t.Fatalf("got %+v", summary)
	}
}

func TestNewWordsShrinkWithTheBacklogTheDayStartedWith(t *testing.T) {
	ctx := context.Background()
	f := newFixture(t, 200)
	_, err := f.pool.Exec(ctx, `
		INSERT INTO cards (word_id, introduced_on, due_on, stability, difficulty, last_reviewed_on)
		SELECT id, '2026-02-01', '2026-02-10', ordinal + 1, 5, '2026-02-01' FROM words WHERE ordinal < 90`)
	if err != nil {
		t.Fatal(err)
	}
	if summary := f.summary(); summary.NewGoal != 5 || summary.NewInRound != 5 || summary.ExtraWordsPaused {
		t.Fatalf("got %+v", summary)
	}
	for _, item := range f.queuedReviews()[:30] {
		f.review(item.Word.ID, study.Recalled)
	}
	items := f.queue()
	if len(items) != 5 {
		t.Fatalf("got %d new words after a round", len(items))
	}
	for _, item := range items {
		f.introduce(item.Word.ID)
		f.review(item.Word.ID, study.Recalled)
	}
	for range 2 {
		if err := f.service.AddExtraWords(ctx, 5); err != nil {
			t.Fatal(err)
		}
		if got := f.summary().NewInRound; got != 5 {
			t.Fatalf("got %d extra words", got)
		}
		for _, item := range f.queue() {
			if item.Mode == "learn" {
				f.introduce(item.Word.ID)
				f.review(item.Word.ID, study.Recalled)
			}
		}
	}
}

func TestTheRoundSizeCanBeChanged(t *testing.T) {
	ctx := context.Background()
	f := newFixture(t, 60)
	_, err := f.pool.Exec(ctx, `
		INSERT INTO cards (word_id, introduced_on, due_on, stability, difficulty, last_reviewed_on)
		SELECT id, '2026-02-01', '2026-02-10', ordinal + 1, 5, '2026-02-01' FROM words WHERE ordinal < 45`)
	if err != nil {
		t.Fatal(err)
	}
	if err := f.service.SetReviewsPerRound(ctx, 50); err != nil {
		t.Fatal(err)
	}
	if summary := f.summary(); summary.ReviewsPerRound != 50 || summary.ReviewsInRound != 45 || summary.NewInRound != 10 {
		t.Fatalf("got %+v", summary)
	}
	backup, err := f.service.Backup(ctx)
	if err != nil || backup.ReviewsPerRound != 50 {
		t.Fatalf("got %d, %v", backup.ReviewsPerRound, err)
	}
	backup.ReviewsPerRound = 0
	if err := f.service.Restore(ctx, backup); err != nil {
		t.Fatal(err)
	}
	if summary := f.summary(); summary.ReviewsPerRound != 40 {
		t.Fatalf("got %d after restoring an older backup", summary.ReviewsPerRound)
	}
}

func TestAWordForgottenThreeTimesInADayWaitsUntilTomorrow(t *testing.T) {
	f := newFixture(t, 1)
	id := f.queue()[0].Word.ID
	f.introduce(id)
	f.review(id, study.Forgot)
	if again := f.review(id, study.Forgot); again.DueOn != "2026-03-10" {
		t.Fatalf("second miss is due on %s", again.DueOn)
	}
	if items := f.queue(); len(items) != 1 || items[0].MissedToday != 2 {
		t.Fatalf("got %+v", items)
	}
	reviewID := uuid.New()
	third, err := f.service.Review(context.Background(), id, reviewID, study.Forgot)
	if err != nil || third.DueOn != "2026-03-11" || len(f.queue()) != 0 {
		t.Fatalf("third miss: %+v, %v", third, err)
	}
	if err := f.service.UndoReview(context.Background(), id, reviewID); err != nil {
		t.Fatal(err)
	}
	if items := f.queue(); len(items) != 1 {
		t.Fatalf("got %d items after undo", len(items))
	}
	f.review(id, study.Forgot)
	f.now = f.now.AddDate(0, 0, 1)
	if items := f.queue(); len(items) != 1 || items[0].MissedToday != 0 {
		t.Fatalf("next day: %+v", items)
	}
}

func TestQueueCountsTheDaysAWordWasForgotten(t *testing.T) {
	f := newFixture(t, 1)
	id := f.queue()[0].Word.ID
	f.introduce(id)
	f.review(id, study.Forgot)
	f.review(id, study.Recalled)
	for range 2 {
		f.now = f.now.AddDate(0, 0, 60)
		f.review(id, study.Forgot)
		f.review(id, study.Forgot)
		f.review(id, study.Recalled)
	}
	f.now = f.now.AddDate(0, 0, 60)
	if items := f.queue(); len(items) != 1 || items[0].DaysForgotten != 2 {
		t.Fatalf("got %+v", items)
	}
}

func TestReviewsShowTheReadableStoriesInTurn(t *testing.T) {
	f := newFixture(t, 3)
	file := booktest.File("word000", "word001", "word002")
	for page, title := range []string{"First", "Second", "Third"} {
		file.Readings = append(file.Readings, book.ImportReading{Title: title, Translation: "短文", Page: page + 1, Extra: true, Paragraphs: []book.Paragraph{
			{Text: title + " time we saw word000 here.", Translation: "這裡。", Focus: []string{"word000"}},
			{Text: "And word000 was still there.", Translation: "那裡。", Focus: []string{"word000"}},
		}})
	}
	if err := book.NewStore(f.pool).Import(context.Background(), file); err != nil {
		t.Fatal(err)
	}
	id := f.queue()[0].Word.ID
	next := f.queue()[1].Word.ID
	var titles []string
	see := func() {
		items := f.queue()
		at := slices.IndexFunc(items, func(item study.QueueItem) bool { return item.Word.ID == id })
		titles = append(titles, items[at].Word.Story.Title)
	}
	see()
	for _, wordID := range []int64{id, next} {
		f.introduce(wordID)
		f.review(wordID, study.Recalled)
	}
	for range 3 {
		f.now = f.now.AddDate(3, 0, 0)
		see()
		f.review(id, study.Recalled)
	}
	if want := []string{"First", "Second", "First", "Second"}; !slices.Equal(titles, want) {
		t.Fatalf("got %v, want %v", titles, want)
	}
}

func TestEveryOtherReviewShowsAnEpisodeAlreadyRead(t *testing.T) {
	ctx := context.Background()
	f := newFixture(t, 3)
	file := booktest.File("word000", "word001", "word002")
	for page, title := range []string{"Story", "Serial 1", "Serial 2"} {
		translation := "短文"
		if page > 0 {
			translation = title + "（連載）"
		}
		file.Readings = append(file.Readings, book.ImportReading{Title: title, Translation: translation, Page: 1, Extra: true, Paragraphs: []book.Paragraph{
			{Text: title + " time we saw word000 here.", Translation: "這裡。", Focus: []string{"word000"}},
		}})
	}
	store := book.NewStore(f.pool)
	if err := store.Import(ctx, file); err != nil {
		t.Fatal(err)
	}
	readings, err := store.Readings(ctx)
	if err != nil {
		t.Fatal(err)
	}
	for _, reading := range readings {
		if reading.Title == "Serial 1" {
			if _, err := store.FinishReading(ctx, reading.ID, f.now, nil); err != nil {
				t.Fatal(err)
			}
		}
	}
	id := f.queue()[0].Word.ID
	var titles []string
	for range 4 {
		items := f.queue()
		at := slices.IndexFunc(items, func(item study.QueueItem) bool { return item.Word.ID == id })
		titles = append(titles, items[at].Word.Story.Title)
		for _, item := range items {
			f.introduce(item.Word.ID)
			f.review(item.Word.ID, study.Recalled)
		}
		f.now = f.now.AddDate(3, 0, 0)
	}
	if want := []string{"Story", "Serial 1", "Story", "Serial 1"}; !slices.Equal(titles, want) {
		t.Fatalf("got %v, want %v", titles, want)
	}
}

func TestTheFirstReviewShowsAnEasyStory(t *testing.T) {
	f := newFixture(t, 3)
	file := booktest.File("word000", "word001", "word002")
	for page, translation := range []string{"第一篇", "第二篇", "第三篇（簡單）"} {
		file.Readings = append(file.Readings, book.ImportReading{Title: translation, Translation: translation, Page: page + 1, Extra: true, Paragraphs: []book.Paragraph{
			{Text: "One day we saw word000 here.", Translation: "這裡。", Focus: []string{"word000"}},
		}})
	}
	if err := book.NewStore(f.pool).Import(context.Background(), file); err != nil {
		t.Fatal(err)
	}
	item := f.queue()[0]
	if item.Word.Story.Title != "第一篇" {
		t.Fatalf("a new word shows a story with words not learned yet: %q", item.Word.Story.Title)
	}
	for _, next := range f.queue() {
		f.introduce(next.Word.ID)
		f.review(next.Word.ID, study.Recalled)
	}
	f.now = f.now.AddDate(3, 0, 0)
	items := f.queue()
	at := slices.IndexFunc(items, func(next study.QueueItem) bool { return next.Word.ID == item.Word.ID })
	if title := items[at].Word.Story.Title; title != "第三篇（簡單）" {
		t.Fatalf("the first review shows %q", title)
	}
}

func (f *fixture) forgottenIn(title string) []string {
	f.t.Helper()
	readings, err := f.service.Readings(context.Background())
	if err != nil {
		f.t.Fatal(err)
	}
	at := slices.IndexFunc(readings, func(reading study.ReadingTitle) bool { return reading.Title == title })
	words, err := f.service.ReadingWords(context.Background(), readings[at].ID)
	if err != nil {
		f.t.Fatal(err)
	}
	var forgotten []string
	for _, word := range words {
		if word.ForgottenLately {
			forgotten = append(forgotten, word.Headword)
		}
	}
	return forgotten
}

func TestStoriesCountTheWordsForgottenLately(t *testing.T) {
	ctx := context.Background()
	f := newFixture(t, 3)
	file := booktest.File("word000", "word001", "word002")
	story := func(title string, focus ...string) book.ImportReading {
		return book.ImportReading{Title: title, Translation: "短文", Page: 3, Extra: true, Paragraphs: []book.Paragraph{{Text: "We saw word000, word001 and word002.", Translation: "看到。", Focus: focus}}}
	}
	file.Readings = []book.ImportReading{story("Both", "word000", "word001"), story("One", "word000", "word002"), story("Read", "word000", "word001")}
	store := book.NewStore(f.pool)
	if err := store.Import(ctx, file); err != nil {
		t.Fatal(err)
	}
	counts := func() map[string]int {
		readings, err := f.service.Readings(ctx)
		if err != nil {
			t.Fatal(err)
		}
		found := map[string]int{}
		for _, reading := range readings {
			found[reading.Title] = reading.ForgottenCount
			if reading.Title == "Read" && !reading.Finished {
				if _, err := store.FinishReading(ctx, reading.ID, time.Now(), nil); err != nil {
					t.Fatal(err)
				}
			}
		}
		return found
	}
	items := f.queue()
	for _, item := range items {
		f.introduce(item.Word.ID)
		f.review(item.Word.ID, study.Recalled)
	}
	if got := counts(); got["Both"] != 0 {
		t.Fatalf("before forgetting: %v", got)
	}
	f.now = f.now.AddDate(0, 0, 60)
	f.review(items[0].Word.ID, study.Forgot)
	f.review(items[1].Word.ID, study.Forgot)
	if got, want := counts(), map[string]int{"Both": 2, "One": 1, "Read": 0}; !maps.Equal(got, want) {
		t.Fatalf("got %v, want %v", got, want)
	}
	if got, want := f.forgottenIn("Read"), []string{"word000", "word001"}; !slices.Equal(got, want) {
		t.Fatalf("forgotten words of the story: got %v, want %v", got, want)
	}
	f.now = f.now.AddDate(0, 0, 14)
	if got := f.forgottenIn("Read"); len(got) != 0 {
		t.Fatalf("forgotten words of the story two weeks later: %v", got)
	}
	if got := counts(); got["Both"] != 0 {
		t.Fatalf("two weeks later: %v", got)
	}
}

func TestStoriesTellHowManyWordsAreLeft(t *testing.T) {
	ctx := context.Background()
	f := newFixture(t, 3)
	file := booktest.File("word000", "word001", "word002")
	story := func(title string, page int, extra bool) book.ImportReading {
		return book.ImportReading{Title: title, Translation: "短文", Page: page, Extra: extra, Paragraphs: []book.Paragraph{{Text: "We saw it.", Translation: "看到。"}}}
	}
	file.Readings = []book.ImportReading{story("First", 1, true), story("Second", 2, true), story("Third", 3, true), story("Book", 3, false)}
	if err := book.NewStore(f.pool).Import(ctx, file); err != nil {
		t.Fatal(err)
	}
	first := f.queue()[0].Word.ID
	f.introduce(first)
	f.review(first, study.Recalled)
	readings, err := f.service.Readings(ctx)
	if err != nil {
		t.Fatal(err)
	}
	got := map[string]int{}
	for _, reading := range readings {
		got[reading.Title] = reading.WordsLeft
	}
	if want := map[string]int{"First": 0, "Second": 1, "Third": 2, "Book": 0}; !maps.Equal(got, want) {
		t.Fatalf("got %v, want %v", got, want)
	}
}

func TestAForgottenWordStaysInTheRoundAfterLeaving(t *testing.T) {
	ctx := context.Background()
	f := newFixture(t, 60)
	_, err := f.pool.Exec(ctx, `
		INSERT INTO cards (word_id, introduced_on, due_on, stability, difficulty, last_reviewed_on)
		SELECT id, '2026-02-01', '2026-02-10', ordinal + 1, 5, '2026-02-01' FROM words WHERE ordinal < 60`)
	if err != nil {
		t.Fatal(err)
	}
	opening := f.queue()
	missed := opening[0].Word.ID
	f.review(missed, study.Forgot)
	f.review(opening[1].Word.ID, study.Recalled)
	left := f.queue()
	if len(left) != len(opening)-1 || left[len(left)-1].Word.ID != missed {
		t.Fatalf("got %d items ending with word %d, want word %d", len(left), left[len(left)-1].Word.ID, missed)
	}
}

func TestMissedPracticeWordsCanBeReviewedTomorrow(t *testing.T) {
	ctx := context.Background()
	f := newFixture(t, 3)
	ids := []int64{}
	for _, item := range f.queue() {
		ids = append(ids, item.Word.ID)
		f.introduce(item.Word.ID)
		f.review(item.Word.ID, study.Easy)
	}
	if got := f.summary().DueTomorrow; got != 0 {
		t.Fatalf("got %d due tomorrow", got)
	}
	if err := f.service.ReviewByTomorrow(ctx, ids[:2]); err != nil {
		t.Fatal(err)
	}
	if got := f.summary().DueTomorrow; got != 2 {
		t.Fatalf("got %d due tomorrow, want 2", got)
	}
	f.now = f.now.AddDate(0, 0, 1)
	if got := f.queue(); len(got) != 2 {
		t.Fatalf("got %d reviews the next day", len(got))
	}
}

func TestWordsAskedForTomorrowComeBeforeTheBacklog(t *testing.T) {
	ctx := context.Background()
	f := newFixture(t, 40)
	if err := f.service.SetReviewsPerRound(ctx, 20); err != nil {
		t.Fatal(err)
	}
	if err := f.service.SetNewPerDay(ctx, 30); err != nil {
		t.Fatal(err)
	}
	var ids []int64
	for _, item := range f.queue() {
		f.introduce(item.Word.ID)
		f.review(item.Word.ID, study.Recalled)
		ids = append(ids, item.Word.ID)
	}
	f.now = f.now.AddDate(0, 0, 10)
	last := f.queue()[19].Word.ID
	wanted := []int64{ids[len(ids)-1], ids[len(ids)-2]}
	if slices.Contains(wanted, last) || slices.ContainsFunc(f.queue(), func(item study.QueueItem) bool { return slices.Contains(wanted, item.Word.ID) }) {
		t.Fatal("the asked words should start outside the round")
	}
	if err := f.service.ReviewByTomorrow(ctx, wanted); err != nil {
		t.Fatal(err)
	}
	f.now = f.now.AddDate(0, 0, 1)
	for _, item := range f.queue()[:2] {
		if !slices.Contains(wanted, item.Word.ID) {
			t.Fatalf("got word %d first, want one of %v", item.Word.ID, wanted)
		}
		f.review(item.Word.ID, study.Forgot)
	}
	if first := f.queue()[0].Word.ID; slices.Contains(wanted, first) {
		t.Fatalf("got word %d first again after it was answered", first)
	}
}

func TestWordsSeenOnAnEarlierDayAreRecalledFirst(t *testing.T) {
	f := newFixture(t, 12)
	opening := f.queue()
	f.introduce(opening[0].Word.ID)
	f.review(opening[0].Word.ID, study.Recalled)
	f.introduce(opening[1].Word.ID)
	if left := f.queue(); left[len(left)-1].Word.ID != opening[1].Word.ID {
		t.Fatal("a word seen today should be recalled last")
	}
	f.now = f.now.AddDate(0, 0, 10)
	if next := f.queue(); next[0].Word.ID != opening[1].Word.ID || next[1].Word.ID != opening[0].Word.ID {
		t.Fatalf("got words %d and %d first", next[0].Word.ID, next[1].Word.ID)
	}
}

func TestFinishOptionsAgreeWithTheSummary(t *testing.T) {
	f := newFixture(t, 200)
	options, err := f.service.FinishOptions(context.Background(), 7, time.Time{})
	if err != nil {
		t.Fatal(err)
	}
	days := map[int]int{}
	for _, option := range options.NewPerDay {
		days[option.Count] = option.Days
	}
	if days[10] != f.summary().DaysToFinish || days[5] <= days[10] || days[20] >= days[10] {
		t.Fatalf("got %+v, want %d days with 10 a day", options, f.summary().DaysToFinish)
	}
	if len(options.ReviewsPerRound) != 4 || options.ReviewsPerRound[1].Days != days[10] {
		t.Fatalf("got %+v", options.ReviewsPerRound)
	}
	partTime, err := f.service.FinishOptions(context.Background(), 3, time.Time{})
	if err != nil {
		t.Fatal(err)
	}
	if partTime.ReviewsPerRound[1].Days < 2*days[10] {
		t.Fatalf("got %+v with three days a week, %d with every day", partTime.ReviewsPerRound, days[10])
	}
}

func TestFinishOptionsIncludeTheChosenAmounts(t *testing.T) {
	f := newFixture(t, 200)
	if err := f.service.SetNewPerDay(context.Background(), 8); err != nil {
		t.Fatal(err)
	}
	options, err := f.service.FinishOptions(context.Background(), 7, time.Time{})
	if err != nil {
		t.Fatal(err)
	}
	counts := make([]int, 0, len(options.NewPerDay))
	for _, option := range options.NewPerDay {
		counts = append(counts, option.Count)
	}
	if !slices.Equal(counts, []int{5, 8, 10, 15, 20, 30}) || options.NewPerDay[1].Days != f.summary().DaysToFinish {
		t.Fatalf("got %+v", options.NewPerDay)
	}
}

func TestFinishOptionsTellWhenTheBacklogIsGone(t *testing.T) {
	f := newFixture(t, 200)
	for _, set := range []func(context.Context, int) error{f.service.SetNewPerDay, f.service.SetReviewsPerRound} {
		if err := set(context.Background(), 50); err != nil {
			t.Fatal(err)
		}
	}
	for range 3 {
		for _, item := range f.queue() {
			f.introduce(item.Word.ID)
			f.review(item.Word.ID, study.Recalled)
		}
		f.now = f.now.AddDate(0, 0, 1)
	}
	f.now = f.now.AddDate(0, 0, 60)
	if err := f.service.SetReviewsPerRound(context.Background(), 20); err != nil {
		t.Fatal(err)
	}
	for _, daysPerWeek := range []float64{7, 2} {
		options, err := f.service.FinishOptions(context.Background(), daysPerWeek, time.Time{})
		if err != nil {
			t.Fatal(err)
		}
		slow, fast := options.ReviewsPerRound[0].DaysToCatchUp, options.ReviewsPerRound[3].DaysToCatchUp
		if slow == nil || fast == nil || *slow != f.summary().DaysToCatchUp || *fast >= *slow || *slow < 3 {
			t.Fatalf("got %+v, the summary says %d", options.ReviewsPerRound, f.summary().DaysToCatchUp)
		}
		if options.NewPerDay[0].DaysToCatchUp != nil {
			t.Fatalf("got %+v", options.NewPerDay)
		}
	}
}

func TestTheForecastDoesNotCountASecondRoundToday(t *testing.T) {
	f := newFixture(t, 40)
	if err := f.service.SetNewPerDay(context.Background(), 40); err != nil {
		t.Fatal(err)
	}
	if err := f.service.SetReviewsPerRound(context.Background(), 10); err != nil {
		t.Fatal(err)
	}
	for _, item := range f.queue() {
		f.introduce(item.Word.ID)
		f.review(item.Word.ID, study.Recalled)
	}
	f.now = f.now.AddDate(0, 0, 30)
	before := f.summary().DaysToCatchUp
	for _, item := range f.queue()[:10] {
		f.review(item.Word.ID, study.Recalled)
	}
	if after := f.summary(); !after.RoundFinished || before < 3 || after.DaysToCatchUp != before {
		t.Fatalf("got %d days before and %+v after", before, after)
	}
}

func TestForgottenWordsComeBackFirstTheNextDay(t *testing.T) {
	f := newFixture(t, 30)
	if err := f.service.SetNewPerDay(context.Background(), 40); err != nil {
		t.Fatal(err)
	}
	for _, item := range f.queue() {
		f.introduce(item.Word.ID)
		f.review(item.Word.ID, study.Recalled)
	}
	f.now = f.now.AddDate(0, 0, 40)
	forgotten := f.queue()[0].Word.ID
	for range 3 {
		f.review(forgotten, study.Forgot)
	}
	f.now = f.now.AddDate(0, 0, 1)
	if first := f.queue()[0].Word.ID; first != forgotten {
		t.Fatalf("got word %d first, want %d", first, forgotten)
	}
}

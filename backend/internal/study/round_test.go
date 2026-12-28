package study_test

import (
	"context"
	"fmt"
	"math/rand/v2"
	"slices"
	"strings"
	"testing"

	"github.com/google/uuid"

	"github.com/Jyunlion/english_vocabulary/backend/internal/book"
	"github.com/Jyunlion/english_vocabulary/backend/internal/book/booktest"
	"github.com/Jyunlion/english_vocabulary/backend/internal/study"
)

type openRound struct {
	undo                              func()
	lastReview                        uuid.UUID
	pending, spare                    []study.QueueItem
	learned, recalled, known, repeats int
}

func openRoundFrom(queue study.Queue) *openRound {
	return &openRound{pending: slices.Clone(queue.Items), spare: queue.Spare, learned: queue.LearnedToday, recalled: queue.RecalledToday, known: queue.KnownToday, repeats: queue.RepeatedToday}
}

func (r *openRound) next() study.QueueItem {
	item := r.pending[0]
	r.pending = r.pending[1:]
	return item
}

func (r *openRound) rememberFor(f *fixture, wordID int64) {
	before := *r
	before.pending, before.spare = slices.Clone(r.pending), slices.Clone(r.spare)
	r.lastReview = uuid.New()
	reviewID := r.lastReview
	r.undo = func() {
		if err := f.service.UndoReview(context.Background(), wordID, reviewID); err != nil {
			f.t.Fatal(err)
		}
		*r = before
		r.undo = nil
	}
}

func (r *openRound) learn(f *fixture) {
	item := r.next()
	f.introduce(item.Word.ID)
	item.Mode = "review"
	r.pending = append(r.pending, item)
	r.learned++
	r.undo = nil
}

func (r *openRound) markKnown(f *fixture) {
	r.rememberFor(f, r.pending[0].Word.ID)
	f.markKnownAs(r.next().Word.ID, r.lastReview)
	r.known++
	if len(r.spare) > 0 {
		r.pending = append(r.pending, r.spare[0])
		r.spare = r.spare[1:]
	}
}

func (r *openRound) rate(f *fixture, rating study.Rating) {
	r.rememberFor(f, r.pending[0].Word.ID)
	item := r.next()
	if _, err := f.service.Review(context.Background(), item.Word.ID, r.lastReview, rating); err != nil {
		f.t.Fatal(err)
	}
	if item.LearnedOnPage > 0 {
		item.LearnedOnPage = 0
		r.repeats++
	}
	if rating != study.Forgot {
		r.recalled++
		return
	}
	if item.MissedToday++; item.MissedToday < 3 {
		r.pending = append(r.pending, item)
	}
}

func (r *openRound) String() string {
	return describeRound(r.pending, r.learned, r.recalled, r.known, r.repeats)
}

func describeRound(items []study.QueueItem, learned, recalled, known, repeats int) string {
	words := make([]string, 0, len(items))
	for _, item := range items {
		words = append(words, fmt.Sprintf("%s %s %d", strings.ToLower(item.Word.Headword), item.Mode, item.LearnedOnPage))
	}
	slices.Sort(words)
	return fmt.Sprintf("%d learned, %d recalled, %d known, %d repeated, left %v", learned, recalled, known, repeats, words)
}

func newBookWithRepeatedWords(t *testing.T) *fixture {
	t.Helper()
	ctx := context.Background()
	f := newFixture(t, 1)
	names := make([]string, 70)
	for i := range names {
		names[i] = fmt.Sprintf("word%03d", i)
	}
	file := booktest.File(names...)
	again := booktest.File("Word002", "Word009", "Word014", "Word021", "Word033", "Word040").Sections[0]
	again.Affix = "again-"
	for i := range again.Words {
		again.Words[i].Page = 100 + i
	}
	later := booktest.File("later0", "later1", "later2", "later3", "later4", "later5").Sections[0]
	later.Affix = "later-"
	file.Sections = []book.ImportSection{file.Sections[0], again, later}
	file.Sections[0].Words = file.Sections[0].Words[:45]
	rest := booktest.File(names[45:]...).Sections[0]
	rest.Affix = "rest-"
	file.Sections = append(file.Sections, rest)
	if err := book.NewStore(f.pool).Import(ctx, file); err != nil {
		t.Fatal(err)
	}
	if err := f.service.SetReviewsPerRound(ctx, 10); err != nil {
		t.Fatal(err)
	}
	if err := f.service.SetNewPerDay(ctx, 5); err != nil {
		t.Fatal(err)
	}
	return f
}

func TestLeavingAtAnyMomentKeepsTheRound(t *testing.T) {
	for seed := range uint64(3) {
		t.Run(fmt.Sprint(seed), func(t *testing.T) {
			random := rand.New(rand.NewPCG(seed, 7))
			f := newBookWithRepeatedWords(t)
			for day := range 20 {
				round := openRoundFrom(f.fullQueue())
				for len(round.pending) > 0 {
					switch chance := random.IntN(100); {
					case round.undo != nil && chance >= 90:
						round.undo()
					case round.pending[0].Mode == "learn" && chance < 10:
						round.markKnown(f)
					case round.pending[0].Mode == "learn":
						round.learn(f)
					case chance < 30:
						round.rate(f, study.Forgot)
					case chance < 80:
						round.rate(f, study.Recalled)
					default:
						round.rate(f, study.Easy)
					}
					if len(round.pending) == 0 {
						break
					}
					queue := f.fullQueue()
					if got, want := describeRound(queue.Items, queue.LearnedToday, queue.RecalledToday, queue.KnownToday, queue.RepeatedToday), round.String(); got != want {
						t.Fatalf("day %d: after leaving\ngot  %s\nwant %s", day, got, want)
					}
				}
				if summary := f.summary(); !summary.RoundFinished && summary.ReviewsInRound+summary.NewInRound+summary.ToRecall > 0 {
					t.Fatalf("day %d: %d reviews, %d new words and %d to recall are left", day, summary.ReviewsInRound, summary.NewInRound, summary.ToRecall)
				}
				if learned := f.learnedWordIDs(); len(learned) > 0 && random.IntN(2) == 0 {
					doubted := learned[random.IntN(len(learned))]
					if err := f.service.ReviewByTomorrow(context.Background(), []int64{doubted}); err != nil {
						t.Fatal(err)
					}
				}
				f.expectSameCountsEverywhere()
				f.now = f.now.AddDate(0, 0, 1+random.IntN(10)/8)
			}
		})
	}
}

func (f *fixture) offlineWords() []study.SearchResult {
	copied, err := f.service.OfflineCopy(context.Background())
	if err != nil {
		f.t.Fatal(err)
	}
	return copied.Words
}

func (f *fixture) learnedWordIDs() []int64 {
	var ids []int64
	for _, word := range f.offlineWords() {
		if word.Status != "new" {
			ids = append(ids, word.ID)
		}
	}
	return ids
}

func (f *fixture) expectSameCountsEverywhere() {
	f.t.Helper()
	ctx := context.Background()
	history, err := f.service.History(ctx)
	if err != nil {
		f.t.Fatal(err)
	}
	sections, err := f.service.Sections(ctx)
	if err != nil {
		f.t.Fatal(err)
	}
	inHistory, inSections, known := 0, 0, 0
	for _, day := range history.Days {
		inHistory += day.Learned + day.Known
	}
	for _, section := range sections {
		inSections += section.LearnedCount
	}
	for _, word := range f.offlineWords() {
		if word.Known {
			known++
		}
	}
	summary, offline := f.summary(), len(f.learnedWordIDs())
	if summary.LearnedCount != inHistory || summary.LearnedCount != inSections || summary.LearnedCount != offline || summary.KnownCount != known {
		f.t.Fatalf("learned: summary %d, history %d, sections %d, offline copy %d; known: summary %d, offline copy %d", summary.LearnedCount, inHistory, inSections, offline, summary.KnownCount, known)
	}
}

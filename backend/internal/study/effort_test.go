package study_test

import (
	"context"
	"testing"
	"time"

	"github.com/Jyunlion/english_vocabulary/backend/internal/study"
)

func (f *fixture) studyFor(days, stepsPerDay int) {
	f.t.Helper()
	for range days {
		pending := f.queue()
		for step := 0; step < stepsPerDay && len(pending) > 0; step++ {
			item := pending[0]
			pending = pending[1:]
			if item.Mode == "learn" {
				f.introduce(item.Word.ID)
				item.Mode = "review"
				pending = append(pending, item)
				continue
			}
			f.review(item.Word.ID, study.Recalled)
		}
		f.now = f.now.AddDate(0, 0, 1)
	}
}

func TestDaysLeftUnfinishedMakeTheExpectedFinishLater(t *testing.T) {
	const everything = 1000
	ctx := context.Background()
	finisher := newFixture(t, 400)
	finisher.studyFor(16, everything)
	steady := finisher.summary()
	if steady.UnfinishedLately != 0 || steady.DaysToFinishAtPace != steady.DaysToFinish {
		t.Fatalf("finishing every day: %d unfinished, %d and %d days", steady.UnfinishedLately, steady.DaysToFinishAtPace, steady.DaysToFinish)
	}
	if err := finisher.service.SetNewPerDay(ctx, 30); err != nil {
		t.Fatal(err)
	}
	if got := finisher.summary().UnfinishedLately; got != 0 {
		t.Fatalf("earlier days count as unfinished after asking for more: %d", got)
	}

	hurried := newFixture(t, 400)
	hurried.studyFor(16, 10)
	short := hurried.summary()
	if short.ActiveLately != short.LatelyDays || short.UnfinishedLately < 8 {
		t.Fatalf("got %d of %d days, %d unfinished", short.ActiveLately, short.LatelyDays, short.UnfinishedLately)
	}
	options, err := hurried.service.FinishOptions(ctx, study.RecentPace, time.Time{})
	if err != nil {
		t.Fatal(err)
	}
	for _, option := range options.NewPerDay {
		if option.Count == short.NewPerDay && option.Days != short.DaysToFinishAtPace {
			t.Fatalf("comparing settings expects %d days, the summary %d", option.Days, short.DaysToFinishAtPace)
		}
	}
	learnedPerDay := float64(short.LearnedCount) / 16
	atThisRate := float64(short.NotIntroduced) / learnedPerDay
	if days := float64(short.DaysToFinishAtPace); days < atThisRate || days > 3*atThisRate || days < 2*float64(short.DaysToFinish) {
		t.Fatalf("expected %v days, %v at the rate so far, %d when finishing every day", days, atThisRate, short.DaysToFinish)
	}
}

package study_test

import (
	"context"
	"testing"
	"time"
)

func TestExamPlanIsKeptAndRestored(t *testing.T) {
	f := newFixture(t, 3)
	ctx := context.Background()
	if summary := f.summary(); summary.TargetDate != "" || summary.DaysPerWeek != 0 {
		t.Fatalf("a new account has the plan %q, %d", summary.TargetDate, summary.DaysPerWeek)
	}
	day := time.Date(2027, 3, 14, 0, 0, 0, 0, time.UTC)
	if err := f.service.SetTarget(ctx, &day); err != nil {
		t.Fatal(err)
	}
	if err := f.service.SetDaysPerWeek(ctx, 4); err != nil {
		t.Fatal(err)
	}
	if summary := f.summary(); summary.TargetDate != "2027-03-14" || summary.DaysPerWeek != 4 {
		t.Fatalf("got the plan %q, %d", summary.TargetDate, summary.DaysPerWeek)
	}
	backup := f.backup()
	if err := f.service.SetTarget(ctx, nil); err != nil {
		t.Fatal(err)
	}
	if summary := f.summary(); summary.TargetDate != "" {
		t.Fatalf("the cleared target is still %q", summary.TargetDate)
	}
	if _, err := f.service.Restore(ctx, backup); err != nil {
		t.Fatal(err)
	}
	if summary := f.summary(); summary.TargetDate != "2027-03-14" || summary.DaysPerWeek != 4 {
		t.Fatalf("restored the plan %q, %d", summary.TargetDate, summary.DaysPerWeek)
	}
	backup.TargetOn, backup.DaysPerWeek = nil, nil
	if _, err := f.service.Restore(ctx, backup); err != nil {
		t.Fatal(err)
	}
	if summary := f.summary(); summary.TargetDate != "2027-03-14" || summary.DaysPerWeek != 4 {
		t.Fatalf("a backup without a plan changed it to %q, %d", summary.TargetDate, summary.DaysPerWeek)
	}
}

func TestTheExpectedFinishFollowsThePlannedDaysPerWeek(t *testing.T) {
	f := newFixture(t, 400)
	ctx := context.Background()
	everyDay := f.summary().DaysToFinish
	if err := f.service.SetDaysPerWeek(ctx, 4); err != nil {
		t.Fatal(err)
	}
	planned := f.summary()
	if planned.DaysToFinish <= everyDay*3/2 || planned.DaysToFinishAtPace != planned.DaysToFinish {
		t.Fatalf("four days a week: %d and %d days, every day: %d", planned.DaysToFinish, planned.DaysToFinishAtPace, everyDay)
	}
	options, err := f.service.FinishOptions(ctx, 4, time.Time{})
	if err != nil {
		t.Fatal(err)
	}
	for _, option := range options.NewPerDay {
		if option.Count == planned.NewPerDay && option.Days != planned.DaysToFinish {
			t.Fatalf("the comparison says %d days, the summary %d", option.Days, planned.DaysToFinish)
		}
	}
	f.studyFor(16, 1000)
	if got := f.summary(); got.DaysToFinishAtPace >= got.DaysToFinish {
		t.Fatalf("coming every day: %d days at that pace, %d as planned", got.DaysToFinishAtPace, got.DaysToFinish)
	}
}

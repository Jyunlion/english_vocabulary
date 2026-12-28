package study

import (
	"testing"
	"time"
)

func TestMoreReviewsFinishSoonerForSomeoneWhoComesThreeDaysAWeek(t *testing.T) {
	p := projection{
		today:      time.Date(2026, 3, 10, 0, 0, 0, 0, time.UTC),
		settings:   settings{newPerDay: 10, reviewsPerRound: 40},
		memory:     0.9,
		attendance: 3.0 / 7,
		newNow:     10,
		unseen:     1800,
		fresh:      1800,
	}
	days := p.daysToFinish()
	if saved := p.daysSavedByReviews(days); saved < 30 || saved >= days {
		t.Fatalf("saved %d of %d days", saved, days)
	}
	p.settings.reviewsPerRound = 50
	if saved := p.daysSavedByReviews(days); saved != 0 {
		t.Fatalf("saved %d days at the most reviews", saved)
	}
}

func BenchmarkForecast(b *testing.B) {
	p := projection{today: time.Date(2026, 3, 10, 0, 0, 0, 0, time.UTC), settings: settings{newPerDay: 10, reviewsPerRound: 40}, memory: 0.9, attendance: 3.0 / 7, unseen: 1800, fresh: 1800}
	for b.Loop() {
		p.forecast()
	}
}

func BenchmarkForecastWithShortDays(b *testing.B) {
	p := projection{today: time.Date(2026, 3, 10, 0, 0, 0, 0, time.UTC), settings: settings{newPerDay: 10, reviewsPerRound: 40}, memory: 0.9, attendance: 1, unseen: 1800, fresh: 1800, effort: effort{shortDaysShare: 1, stepsWhenShort: 20}}
	for b.Loop() {
		p.forecast()
	}
}

package study

import (
	"context"
	"time"
)

const longestDelayDays = 30

type recordedDay struct{}

func OnDay(ctx context.Context, day time.Time) context.Context {
	return context.WithValue(ctx, recordedDay{}, day)
}

func (s *Service) dayOf(ctx context.Context) time.Time {
	today := s.Today()
	day, isGiven := ctx.Value(recordedDay{}).(time.Time)
	if !isGiven || day.After(today) || daysBetween(day, today) > longestDelayDays {
		return today
	}
	return day
}

func (s *Service) momentOf(ctx context.Context) time.Time {
	day := s.dayOf(ctx)
	if day.Equal(s.Today()) {
		return s.now()
	}
	return time.Date(day.Year(), day.Month(), day.Day(), 23, 59, 0, 0, s.zone)
}

func (c card) earliestReviewOn(day time.Time) time.Time {
	if c.IntroducedOn.After(day) {
		day = c.IntroducedOn
	}
	if c.LastReviewedOn != nil && c.LastReviewedOn.After(day) {
		day = *c.LastReviewedOn
	}
	return day
}

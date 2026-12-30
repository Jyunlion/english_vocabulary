package study

import (
	"context"
	"fmt"
	"slices"
	"time"

	"github.com/jackc/pgx/v5"
)

const (
	nearlyWholeRound   = 0.9
	fewestMeasuredDays = 7
)

type effort struct {
	unfinishedDays int
	shortDaysShare float64
	stepsWhenShort int
}

func (e effort) onShortDay(due, newWords int) (reviews, introduced int) {
	stepsBetween := reviewsBetweenNewWords + newWordsAtATime*stepsPerNewWord
	reviews = min(due, e.stepsWhenShort*reviewsBetweenNewWords/stepsBetween)
	introduced = min(newWords, (e.stepsWhenShort-reviews)/stepsPerNewWord)
	reviews = min(due, e.stepsWhenShort-introduced*stepsPerNewWord)
	return reviews, introduced
}

type dailyRecall struct {
	introducedOn time.Time
	reviewedOn   time.Time
	dueOn        *time.Time
	lastOn       *time.Time
}

func (s *Store) dailyRecalls(ctx context.Context, since time.Time) ([]dailyRecall, error) {
	rows, err := s.pool.Query(ctx, `
		SELECT introduced_on, reviewed_on, prior_due_on, prior_last_reviewed_on
		FROM reviews JOIN cards USING (word_id)
		WHERE reviewed_on >= $1 AND (prior_last_reviewed_on IS NULL OR prior_last_reviewed_on < reviewed_on)`, since)
	if err != nil {
		return nil, fmt.Errorf("list daily recalls: %w", err)
	}
	recalls, err := pgx.CollectRows(rows, func(row pgx.CollectableRow) (recall dailyRecall, err error) {
		err = row.Scan(&recall.introducedOn, &recall.reviewedOn, &recall.dueOn, &recall.lastOn)
		return recall, err
	})
	if err != nil {
		return nil, fmt.Errorf("read daily recalls: %w", err)
	}
	return recalls, nil
}

func (s *Store) amountsChangedOn(ctx context.Context) (*time.Time, error) {
	var day *time.Time
	if err := s.pool.QueryRow(ctx, `SELECT amounts_changed_on FROM study_settings`).Scan(&day); err != nil {
		return nil, fmt.Errorf("read when the amounts changed: %w", err)
	}
	return day, nil
}

func (p plan) recentEffort(recalls []dailyRecall, known map[int64]bool, studyDays []time.Time) effort {
	first := p.today.AddDate(0, 0, -paceDays)
	if changedOn := p.changedOn; changedOn != nil && !changedOn.Before(first) {
		first = changedOn.AddDate(0, 0, 1)
	}
	studied, unfinished, short, steps := 0, 0, 0, 0
	var previous time.Time
	for _, day := range slices.SortedFunc(slices.Values(studyDays), time.Time.Compare) {
		daysAway := daysBetween(previous, day)
		previous = day
		if day.Before(first) || !day.Before(p.today) {
			continue
		}
		studied++
		done := p.stepsOn(day, daysAway, recalls, known)
		if !done.reaches(done.left) {
			unfinished++
		}
		if !done.reaches(done.whole) {
			short++
			steps += done.steps
		}
	}
	if studied < fewestMeasuredDays || short == 0 {
		return effort{}
	}
	return effort{unfinishedDays: unfinished, shortDaysShare: float64(short) / float64(studied), stepsWhenShort: steps / short}
}

type stepsDone struct {
	steps int
	whole int
	left  int
}

func (s stepsDone) reaches(expected int) bool {
	return float64(s.steps) >= nearlyWholeRound*float64(expected)
}

func (p plan) stepsOn(day time.Time, daysAway int, recalls []dailyRecall, known map[int64]bool) stepsDone {
	backlog, reviewed, newSteps, seenEarlier := 0, 0, 0, 0
	for _, recall := range recalls {
		isReviewedThen := recall.reviewedOn.Equal(day)
		switch {
		case recall.reviewedOn.Before(day):
			continue
		case recall.lastOn == nil:
			if recall.introducedOn.Before(day) {
				seenEarlier++
			}
			if isReviewedThen {
				newSteps++
			}
		case recall.lastOn.Before(day) && !recall.dueOn.After(day):
			backlog++
			if isReviewedThen {
				reviewed++
			}
		}
	}
	unseen := -len(p.cards)
	for _, section := range p.sections {
		unseen += len(section.WordIDs)
	}
	for id, c := range p.cards {
		wasDue := c.LastReviewedOn != nil && c.LastReviewedOn.Before(day) && !c.DueOn.After(day)
		if wasDue {
			backlog++
		}
		if c.IntroducedOn.Equal(day) && !known[id] {
			newSteps++
		}
		if !c.IntroducedOn.Before(day) {
			unseen++
		}
	}
	newGoal := min(easedAfterBreak(newWordGoal(p.settings, backlog, unseen), daysAway, backlog), unseen)
	whole := min(backlog, p.settings.reviewsPerRound) + stepsPerNewWord*newGoal
	return stepsDone{steps: reviewed + newSteps, whole: whole, left: whole - seenEarlier}
}

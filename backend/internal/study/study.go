package study

import (
	"context"
	"errors"
	"fmt"
	"slices"
	"strings"
	"time"

	"github.com/google/uuid"

	"github.com/Jyunlion/english_vocabulary/backend/internal/book"
	"github.com/Jyunlion/english_vocabulary/backend/internal/concurrent"
)

const (
	promisedDays           = 1
	pauseExtraWordsBeyond  = 100
	recentDays             = 14
	paceDays               = 56
	enoughPaceDays         = 14
	MaxNewPerDay           = 50
	MinReviewsPerRound     = 10
	MaxReviewsPerRound     = 100
	defaultReviewsPerRound = 40
	searchLimit            = 100
	MaxExtraWords          = 30
	forgottenForStories    = 200
	reviewsBetweenNewWords = 10
	newWordsAtATime        = 3
)

var (
	ErrNotFound    = errors.New("word not found")
	ErrNotDue      = errors.New("word is not due")
	ErrNotUndoable = errors.New("review can no longer be undone")
)

type Service struct {
	store *Store
	book  *book.Store
	zone  *time.Location
	now   func() time.Time
}

func NewService(store *Store, bookStore *book.Store, zone *time.Location, now func() time.Time) *Service {
	return &Service{store: store, book: bookStore, zone: zone, now: now}
}

type Day struct {
	Date   string `json:"date"`
	Active bool   `json:"active"`
}

type Summary struct {
	Date               string        `json:"date"`
	TimeZone           string        `json:"timeZone"`
	ReviewsDue         int           `json:"reviewsDue"`
	ReviewsInRound     int           `json:"reviewsInRound"`
	RoundFinished      bool          `json:"roundFinished"`
	ExtraRound         bool          `json:"extraRound"`
	NewInRound         int           `json:"newInRound"`
	RepeatsInRound     int           `json:"repeatsInRound"`
	ToRecall           int           `json:"toRecall"`
	ExtraWordsPaused   bool          `json:"extraWordsPaused"`
	NewGoal            int           `json:"newGoal"`
	IntroducedToday    int           `json:"introducedToday"`
	KnownToday         int           `json:"knownToday"`
	CarriedOverToday   int           `json:"carriedOverToday"`
	ReviewedToday      int           `json:"reviewedToday"`
	DueTomorrow        int           `json:"dueTomorrow"`
	NewPerDay          int           `json:"newPerDay"`
	ReviewsPerRound    int           `json:"reviewsPerRound"`
	Streak             int           `json:"streak"`
	Days               []Day         `json:"days"`
	WordCount          int           `json:"wordCount"`
	LearnedCount       int           `json:"learnedCount"`
	KnownCount         int           `json:"knownCount"`
	ExpectsKnown       bool          `json:"expectsKnown"`
	NotIntroduced      int           `json:"notIntroduced"`
	LearnedThroughPage int           `json:"learnedThroughPage"`
	NewPages           []int         `json:"newPages"`
	PagesToday         []int         `json:"pagesToday"`
	BackupOverdue      bool          `json:"backupOverdue"`
	SectionsFinished   []string      `json:"sectionsFinished"`
	StartedOn          string        `json:"startedOn"`
	ActiveDayCount     int           `json:"activeDayCount"`
	FirmCount          int           `json:"firmCount"`
	LearnedToday       int           `json:"learnedToday"`
	FirmToday          int           `json:"firmToday"`
	TaughtToday        int           `json:"taughtToday"`
	FirmChange         int           `json:"firmChange"`
	WeekLearned        int           `json:"weekLearned"`
	WeekFirm           int           `json:"weekFirm"`
	RepeatsLeft        int           `json:"repeatsLeft"`
	MonthLearned       int           `json:"monthLearned"`
	MonthFirm          int           `json:"monthFirm"`
	Overcame           []Overcome    `json:"overcame"`
	RecalledAgain      RecalledAgain `json:"recalledAgain"`
	FirstWeek          *FirstWeek    `json:"firstWeek,omitempty"`
	RecoveredToday     int           `json:"recoveredToday"`
	StillOutToday      int           `json:"stillOutToday"`
	ForgottenCount     int           `json:"forgottenCount"`
	DaysToFinish       int           `json:"daysToFinish"`
	ActiveLately       int           `json:"activeLately"`
	LatelyDays         int           `json:"latelyDays"`
	UnfinishedLately   int           `json:"unfinishedLately"`
	DaysToFinishAtPace int           `json:"daysToFinishAtPace"`
	DaysSavedByReviews int           `json:"daysSavedByReviews"`
	DaysToCatchUp      int           `json:"daysToCatchUp"`
	TargetDate         string        `json:"targetDate,omitempty"`
	DaysPerWeek        int           `json:"daysPerWeek,omitempty"`
	ChangesTomorrow    bool          `json:"changesTomorrow"`
	Finished           *Finished     `json:"finished,omitempty"`
}

type Finished struct {
	Date          string `json:"date"`
	ActiveDays    int    `json:"activeDays"`
	SteadyReviews int    `json:"steadyReviews"`
}

type QueueItem struct {
	Mode          string        `json:"mode"`
	Word          book.Word     `json:"word"`
	Section       book.Section  `json:"section"`
	Next          NextReview    `json:"next"`
	Introduction  *Introduction `json:"introduction"`
	LearnedOnPage int           `json:"learnedOnPage"`
	MissedToday   int           `json:"missedToday"`
	DaysForgotten int           `json:"daysForgotten"`
	ConfirmsKnown bool          `json:"confirmsKnown,omitempty"`
	Postponed     bool          `json:"postponed,omitempty"`
	Seen          string        `json:"seen,omitempty"`
}

const (
	seenBeforeToday = "earlier"
	seenToday       = "today"
)

type Introduction struct {
	Translation string `json:"translation"`
	WordCount   int    `json:"wordCount"`
}

type Reviewed struct {
	DueOn string     `json:"dueOn"`
	Next  NextReview `json:"next"`
}

type Queue struct {
	Date           string      `json:"date"`
	Items          []QueueItem `json:"items"`
	Spare          []QueueItem `json:"spare"`
	LearnedToday   int         `json:"learnedToday"`
	RepeatedToday  int         `json:"repeatedToday"`
	MetBeforeToday int         `json:"metBeforeToday"`
	RecalledToday  int         `json:"recalledToday"`
	KnownToday     int         `json:"knownToday"`
}

type SectionProgress struct {
	book.Section
	WordCount    int  `json:"wordCount"`
	LearnedCount int  `json:"learnedCount"`
	FirmCount    int  `json:"firmCount"`
	LaterCount   int  `json:"laterCount,omitempty"`
	IsTaught     bool `json:"-"`
}

type WordProgress struct {
	book.Word
	Status           string `json:"status"`
	Known            bool   `json:"known"`
	Postponed        bool   `json:"postponed,omitempty"`
	DueInDays        *int   `json:"dueInDays"`
	FirstTomorrow    bool   `json:"firstTomorrow,omitempty"`
	LearnedElsewhere bool   `json:"learnedElsewhere,omitempty"`
}

type SectionDetail struct {
	book.Section
	Words []WordProgress `json:"words"`
}

type ReadingWord struct {
	WordProgress
	ForgottenLately bool `json:"forgottenLately"`
}

type SearchResult struct {
	WordProgress
	Affix string        `json:"affix"`
	Part  int           `json:"part"`
	Via   *book.Related `json:"via"`
}

type SearchResults struct {
	Words    []SearchResult `json:"words"`
	Similar  bool           `json:"similar"`
	Passages []book.Passage `json:"passages"`
}

type plan struct {
	today     time.Time
	reviews   []int64
	newWords  []int64
	spare     []int64
	toRecall  []int64
	missedNew []int64
	paused    bool
	newGoal   int
	settings  settings
	chosen    settings
	nextGoal  int
	extra     int
	counts    dayCounts
	sections  []book.Section
	cards     map[int64]card
	postponed map[int64]bool
	changedOn *time.Time
}

func (s *Service) plan(ctx context.Context, day time.Time) (plan, error) {
	p := plan{today: day}
	var due []int64
	var asked map[int64]int
	var daysAway int
	var amounts amounts
	err := concurrent.Run(ctx,
		concurrent.Into(&p.sections, s.book.Sections),
		concurrent.Into(&p.cards, s.store.cards),
		concurrent.Into(&p.postponed, s.store.postponedWordIDs),
		concurrent.IntoWith(&amounts, s.store.amountsOn, day),
		concurrent.IntoWith(&p.extra, s.store.extraWords, day),
		concurrent.IntoWith(&p.counts, s.store.countsOn, day),
		concurrent.IntoWith(&due, s.store.dueWordIDs, day),
		concurrent.IntoWith(&asked, s.store.askedForReview, day),
		concurrent.IntoWith(&daysAway, s.store.daysAwayBefore, day),
	)
	if err != nil {
		return p, err
	}
	p.settings, p.chosen, p.changedOn = amounts.onDay, amounts.chosen, amounts.changedOn
	for _, id := range due {
		last := p.cards[id].LastReviewedOn
		switch {
		case last == nil:
			p.toRecall = append(p.toRecall, id)
		case last.Equal(p.today) && asked[id] == 0:
			p.missedNew = append(p.missedNew, id)
		default:
			p.reviews = append(p.reviews, id)
		}
	}
	unseen := p.counts.introduced - p.counts.knownSeenEarlier - len(p.cards)
	for _, section := range p.sections {
		unseen += len(section.WordIDs)
	}
	backlog := len(p.reviews) + p.counts.reviewsDone
	p.newGoal = easedAfterBreak(newWordGoal(p.settings, backlog, unseen), daysAway, backlog)
	p.nextGoal = easedAfterBreak(newWordGoal(p.chosen, backlog, unseen), daysAway, backlog)
	p.paused = p.settings.newPerDay > 0 && backlog >= noNewWordsRounds*p.settings.reviewsPerRound && len(p.reviews) > pauseExtraWordsBeyond && unseen > lastWords
	if p.paused {
		p.extra = 0
	}
	remaining := p.newGoal + p.extra - p.newWordsDone()
	if remaining <= 0 {
		return p, nil
	}
	p.chooseNewWords(remaining)
	repeated, err := s.store.repeatedOnOtherPages(ctx, p.newWords)
	if err != nil {
		return p, err
	}
	p.reviews = slices.DeleteFunc(p.reviews, func(id int64) bool { return repeated[id] > 0 })
	return p, nil
}

func (p plan) changesTomorrow() bool {
	return p.settings != p.chosen
}

func (p plan) newWordsDone() int {
	return p.counts.introduced - p.counts.known + p.counts.carriedOver
}

func (p plan) isFinished() bool {
	hasStudied := p.counts.introduced+p.counts.reviewed > 0
	isNothingLeft := len(p.newWords)+len(p.toRecall)+p.reviewsInRound() == 0
	return p.roundFinished() || p.isExtraRound() || hasStudied && isNothingLeft
}

func (p *plan) chooseNewWords(remaining int) {
	var waiting, postponed []int64
	for _, section := range p.sections {
		for _, id := range section.WordIDs {
			if _, seen := p.cards[id]; seen {
				continue
			}
			if p.postponed[id] {
				postponed = append(postponed, id)
			} else {
				waiting = append(waiting, id)
			}
		}
	}
	waiting = slices.Concat(waiting, postponed)
	count := min(remaining, len(waiting))
	p.newWords, p.spare = waiting[:count], waiting[count:min(2*remaining, len(waiting))]
}

func (p plan) introducing(section book.Section) int64 {
	for _, id := range section.WordIDs {
		if !p.postponed[id] {
			return id
		}
	}
	return section.WordIDs[0]
}

func (p plan) reviewsFinished() bool {
	return p.counts.reviewsDone > 0 && p.counts.reviewsDone%p.settings.reviewsPerRound == 0
}

func (p plan) roundFinished() bool {
	return p.reviewsFinished() && len(p.newWords)+len(p.toRecall)+len(p.missedNew) == 0
}

func (p plan) isExtraRound() bool {
	if p.isRepeatRound() {
		return true
	}
	return p.extra > 0 && p.newWordsDone() >= p.newGoal && len(p.newWords)+len(p.toRecall)+p.reviewsInRound() > 0
}

func (p plan) isRepeatRound() bool {
	return p.counts.reviewsDone > p.settings.reviewsPerRound && !p.reviewsFinished() && len(p.newWords)+len(p.toRecall) == 0 && p.dueInRound() > 0
}

func (p plan) reviewsExpected() int {
	if p.reviewsFinished() {
		return len(p.missedNew)
	}
	return p.reviewsInRound()
}

func (p plan) reviewsInRound() int {
	return p.dueInRound() + len(p.missedNew)
}

func (p plan) dueInRound() int {
	if p.reviewsFinished() && !p.roundFinished() {
		return 0
	}
	return min(len(p.reviews), p.settings.reviewsPerRound-p.counts.reviewsDone%p.settings.reviewsPerRound)
}

func (p plan) recallsByDay() (seenEarlier, seenToday []int64) {
	for _, id := range p.toRecall {
		if p.cards[id].IntroducedOn.Before(p.today) {
			seenEarlier = append(seenEarlier, id)
		} else {
			seenToday = append(seenToday, id)
		}
	}
	return seenEarlier, seenToday
}

func (p plan) roundReviews() []int64 {
	var missed, waiting []int64
	for _, id := range p.reviews {
		if p.cards[id].LastReviewedOn.Equal(p.today) {
			missed = append(missed, id)
		} else {
			waiting = append(waiting, id)
		}
	}
	size := p.dueInRound()
	missed = missed[:min(len(missed), size)]
	return slices.Concat(spreadSections(waiting[:min(len(waiting), size-len(missed))], p.sections), missed, p.missedNew)
}

func (p plan) withNewWordsBetween(reviews []int64) []int64 {
	order := make([]int64, 0, len(reviews)+len(p.newWords))
	waiting := p.newWords
	introduced := p.counts.introduced - p.counts.known
	for i, id := range reviews {
		expected := (p.counts.reviewsDone + i) / reviewsBetweenNewWords * newWordsAtATime
		count := min(max(expected-introduced, 0), len(waiting))
		order = append(append(order, waiting[:count]...), id)
		waiting = waiting[count:]
		introduced += count
	}
	return append(order, waiting...)
}

func (s *Service) Summary(ctx context.Context) (Summary, error) {
	p, err := s.plan(ctx, s.Today())
	if err != nil {
		return Summary{}, err
	}
	summary := p.summary(s.zone)
	var studyDays, activityDays []time.Time
	var before map[int64]learnedBefore
	var tomorrow []DueDay
	var today growth
	var week, month gains
	var often []forgotten
	var projected projection
	var exam examPlan
	var lastBackup *time.Time
	var missed missedToday
	var recalls []dailyRecall
	var known map[int64]bool
	err = concurrent.Run(ctx,
		concurrent.IntoWith(&recalls, s.store.dailyRecalls, p.today.AddDate(0, 0, -paceDays)),
		concurrent.Into(&known, s.store.knownWordIDs),
		concurrent.Into(&studyDays, s.store.studyDays),
		concurrent.Into(&activityDays, s.store.activityDays),
		concurrent.Into(&before, s.store.learnedBefore),
		concurrent.Into(&tomorrow, func(ctx context.Context) ([]DueDay, error) { return s.store.upcoming(ctx, p.today, 1) }),
		concurrent.Into(&summary.LearnedThroughPage, s.store.learnedThroughPage),
		concurrent.IntoWith(&summary.NewPages, s.store.pagesOf, p.newWords),
		concurrent.IntoWith(&summary.PagesToday, s.store.pagesIntroducedOn, p.today),
		concurrent.IntoWith(&today, s.store.growthOn, p.today),
		concurrent.IntoWith(&week, s.store.gainsSince, p.today.AddDate(0, 0, 1-gainDays)),
		concurrent.IntoWith(&month, s.store.gainsSince, p.today.AddDate(0, 0, 1-monthlyGainDays)),
		concurrent.IntoWith(&summary.Overcame, s.store.overcameOn, p.today),
		concurrent.IntoWith(&summary.RecalledAgain, s.store.recalledAgainOn, p.today),
		concurrent.IntoWith(&summary.FirstWeek, s.store.firstWeek, p.today),
		concurrent.IntoWith(&missed, s.store.missedOn, p.today),
		concurrent.Into(&often, func(ctx context.Context) ([]forgotten, error) {
			return s.store.oftenForgotten(ctx, oftenForgottenDays, oftenForgottenLimit)
		}),
		concurrent.IntoWith(&projected, s.projection, p),
		concurrent.Into(&exam, s.store.examPlan),
		concurrent.Into(&lastBackup, s.store.lastBackupOn),
	)
	if err != nil {
		return Summary{}, err
	}
	activeDays := slices.Concat(studyDays, activityDays)
	active := make(map[time.Time]bool, len(activeDays))
	for _, day := range activeDays {
		active[day] = true
	}
	for _, id := range p.newWords {
		if _, repeated := before[id]; repeated {
			summary.RepeatsInRound++
		}
	}
	summary.Streak, summary.ActiveDayCount = streak(activeDays, p.today), len(active)
	if len(studyDays) > 0 {
		summary.StartedOn = slices.MinFunc(studyDays, time.Time.Compare).Format(time.DateOnly)
	}
	for offset := recentDays; offset >= 0; offset-- {
		day := p.today.AddDate(0, 0, -offset)
		summary.Days = append(summary.Days, Day{Date: day.Format(time.DateOnly), Active: active[day]})
	}
	summary.DueTomorrow = tomorrow[0].Count
	summary.KnownCount = len(known)
	summary.ExpectsKnown = projected.knownShare >= noticeableKnownShare
	summary.LearnedToday, summary.FirmToday = today.learned, today.firm
	summary.TaughtToday, summary.FirmChange = today.taught, today.firm-today.slipped
	summary.WeekLearned, summary.WeekFirm = week.learned, week.firm
	summary.MonthLearned, summary.MonthFirm = month.learned, month.firm
	summary.ForgottenCount = len(often)
	summary.RecoveredToday, summary.StillOutToday = missed.recovered, missed.stillOut
	expected := projected.forecast()
	summary.DaysToFinish, summary.DaysToCatchUp = expected.daysToFinish, expected.daysToCatchUp
	if summary.WordCount > 0 && summary.LearnedCount == summary.WordCount {
		if summary.Finished, err = s.finished(ctx, active, expected.steadyReviews); err != nil {
			return Summary{}, err
		}
	}
	if exam.daysPerWeek != nil {
		summary.DaysPerWeek = *exam.daysPerWeek
		if summary.DaysPerWeek < daysInWeek {
			projected.attendance = float64(summary.DaysPerWeek) / daysInWeek
			summary.DaysToFinish = projected.daysToFinish()
		}
	}
	summary.RepeatsLeft = projected.unseen - projected.fresh
	planned := projected
	summary.DaysToFinishAtPace = summary.DaysToFinish
	summary.ActiveLately, summary.LatelyDays = recentAttendance(studyDays, p.today)
	projected.effort = p.recentEffort(recalls, known, studyDays)
	summary.UnfinishedLately = projected.effort.unfinishedDays
	hasSkipped := summary.ActiveLately < summary.LatelyDays || summary.UnfinishedLately > 0
	if summary.LatelyDays >= enoughPaceDays && summary.ActiveLately > 0 && expected.daysToFinish < farthestProjectedDay {
		projected.attendance = float64(summary.ActiveLately) / float64(summary.LatelyDays)
		summary.DaysToFinishAtPace = expected.daysToFinish
		if hasSkipped {
			summary.DaysToFinishAtPace = projected.daysToFinish()
		}
	}
	summary.DaysSavedByReviews = projected.daysSavedByReviews(summary.DaysToFinishAtPace)
	if exam.daysPerWeek != nil {
		summary.DaysSavedByReviews = planned.daysSavedByReviews(summary.DaysToFinish)
	}
	if exam.targetOn != nil {
		summary.TargetDate = exam.targetOn.Format(time.DateOnly)
	}
	summary.BackupOverdue = backupOverdue(lastBackup, studyDays, p.today)
	return summary, nil
}

func (p plan) summary(zone *time.Location) Summary {
	summary := Summary{
		Date:             p.today.Format(time.DateOnly),
		TimeZone:         zone.String(),
		ReviewsDue:       len(p.reviews) + len(p.missedNew),
		ReviewsInRound:   p.reviewsInRound(),
		RoundFinished:    p.roundFinished(),
		ExtraRound:       p.isExtraRound(),
		NewInRound:       len(p.newWords),
		ToRecall:         len(p.toRecall),
		ExtraWordsPaused: p.paused,
		NewGoal:          p.nextGoal,
		IntroducedToday:  p.counts.introduced,
		KnownToday:       p.counts.known,
		CarriedOverToday: p.counts.carriedOver,
		ReviewedToday:    p.counts.reviewed,
		NewPerDay:        p.chosen.newPerDay,
		ReviewsPerRound:  p.chosen.reviewsPerRound,
		ChangesTomorrow:  p.changesTomorrow(),
	}
	for _, c := range p.cards {
		if c.LastReviewedOn != nil {
			summary.LearnedCount++
		}
		if c.Stability >= firmStability {
			summary.FirmCount++
		}
	}
	for _, section := range p.sections {
		summary.WordCount += len(section.WordIDs)
	}
	summary.SectionsFinished = sectionsFinishedOn(p.today, p.sections, p.cards)
	summary.NotIntroduced = summary.WordCount - len(p.cards)
	return summary
}

func (s *Service) finished(ctx context.Context, active map[time.Time]bool, steadyReviews int) (*Finished, error) {
	date, err := s.store.lastFirstRecall(ctx)
	if err != nil {
		return nil, err
	}
	finished := Finished{Date: date.Format(time.DateOnly), SteadyReviews: steadyReviews}
	for day := range active {
		if !day.After(date) {
			finished.ActiveDays++
		}
	}
	return &finished, nil
}

func sectionsFinishedOn(day time.Time, sections []book.Section, cards map[int64]card) []string {
	finished := []string{}
	for _, section := range sections {
		if section.Part == book.AlphabeticalPart {
			continue
		}
		waits := slices.ContainsFunc(section.WordIDs, func(id int64) bool { return cards[id].LastReviewedOn == nil })
		isRecent := slices.ContainsFunc(section.WordIDs, func(id int64) bool { return cards[id].IntroducedOn.Equal(day) })
		if !waits && isRecent && !slices.Contains(finished, section.Affix) {
			finished = append(finished, section.Affix)
		}
	}
	return finished
}

func (s *Service) Queue(ctx context.Context) (Queue, error) {
	return s.queueOn(ctx, s.Today())
}

func (s *Service) TomorrowQueue(ctx context.Context) (Queue, error) {
	return s.queueOn(ctx, s.Today().AddDate(0, 0, 1))
}

func (s *Service) queueOn(ctx context.Context, day time.Time) (Queue, error) {
	p, err := s.plan(ctx, day)
	if err != nil {
		return Queue{}, err
	}
	recallsFromEarlier, recallsFromToday := p.recallsByDay()
	reviews := slices.Concat(spreadSections(recallsFromEarlier, p.sections), p.roundReviews())
	ids := slices.Concat(p.withNewWordsBetween(reviews), recallsFromToday)
	seen := make(map[int64]string, len(p.toRecall))
	for _, id := range recallsFromEarlier {
		seen[id] = seenBeforeToday
	}
	for _, id := range recallsFromToday {
		seen[id] = seenToday
	}
	inRound := len(ids)
	ids = append(ids, p.spare...)
	var words []book.Word
	var affixes []book.Affix
	var before map[int64]learnedBefore
	var misses, daysForgotten, reviewDays map[int64]int
	var learnedThrough int
	var known map[int64]bool
	err = concurrent.Run(ctx,
		concurrent.IntoWith(&words, s.book.Words, ids),
		concurrent.Into(&known, s.store.knownWordIDs),
		concurrent.Into(&affixes, s.book.Affixes),
		concurrent.Into(&before, s.store.learnedBefore),
		concurrent.IntoWith(&misses, s.store.missesOn, p.today),
		concurrent.IntoWith(&daysForgotten, s.store.daysForgotten, ids),
		concurrent.Into(&reviewDays, func(ctx context.Context) (map[int64]int, error) {
			return s.store.reviewDaysBefore(ctx, ids, p.today)
		}),
		concurrent.Into(&learnedThrough, s.store.learnedThroughPage),
	)
	if err != nil {
		return Queue{}, err
	}
	sections := make(map[int64]book.Section, len(p.sections))
	for _, section := range p.sections {
		sections[section.ID] = section
	}
	translations := make(map[string]string, len(affixes))
	for _, affix := range affixes {
		translations[affix.Affix] = affix.Translation
	}
	items := make([]QueueItem, 0, len(words))
	for _, word := range words {
		word.MixUps = mixUpsMet(word, p.cards)
		word.Story = storyInTurn(word, learnedThrough, reviewDays[word.ID])
		section := sections[word.SectionID]
		item := QueueItem{Mode: "review", Word: word, Section: section, MissedToday: misses[word.ID], DaysForgotten: daysForgotten[word.ID], Next: p.cards[word.ID].nextReview(p.today), ConfirmsKnown: known[word.ID] && reviewDays[word.ID] == 1, Postponed: p.postponed[word.ID], Seen: seen[word.ID]}
		if _, isIntroduced := p.cards[word.ID]; !isIntroduced {
			item.Mode = "learn"
			if section.Part != book.AlphabeticalPart && word.ID == p.introducing(section) {
				item.Introduction = &Introduction{Translation: translations[section.Affix], WordCount: len(section.WordIDs)}
			}
			if earlier, repeats := before[word.ID]; repeats {
				item.Mode, item.LearnedOnPage, item.Next = "review", earlier.page, earlier.nextReview(p.today)
			}
		}
		items = append(items, item)
	}
	return Queue{Date: p.today.Format(time.DateOnly), Items: items[:inRound], Spare: items[inRound:], LearnedToday: p.counts.introduced - p.counts.repeats - p.counts.known, RepeatedToday: p.counts.repeats, MetBeforeToday: p.counts.repeats + p.counts.carriedOver - len(recallsFromEarlier), RecalledToday: p.counts.recalled - p.counts.known, KnownToday: p.counts.known}, nil
}

func storyInTurn(word book.Word, learnedThrough, reviewDays int) *book.StorySentence {
	if episodes := word.EpisodesRead; len(episodes) > 0 {
		turn, isEpisodeNext := reviewDays/2, reviewDays%2 == 1
		if isEpisodeNext {
			return &episodes[turn%len(episodes)]
		}
		reviewDays = turn
	}
	readable := slices.DeleteFunc(slices.Clone(word.LaterStories), func(story book.StorySentence) bool { return story.Page > learnedThrough })
	turn := reviewDays % (len(readable) + 1)
	if turn == 0 {
		return word.Story
	}
	isHard := func(story book.StorySentence) bool { return !story.Easy }
	isEasy := func(story book.StorySentence) bool { return story.Easy }
	easyFirst := append(slices.DeleteFunc(slices.Clone(readable), isHard), slices.DeleteFunc(slices.Clone(readable), isEasy)...)
	return &easyFirst[turn-1]
}

func (s *Service) Today() time.Time {
	return studyDay(s.now(), s.zone)
}

func (s *Service) Introduce(ctx context.Context, wordID int64) error {
	return s.store.introduce(ctx, wordID, s.dayOf(ctx))
}

func (s *Service) Review(ctx context.Context, wordID int64, reviewID uuid.UUID, rating Rating) (Reviewed, error) {
	today := s.dayOf(ctx)
	reviewed, err := s.store.review(ctx, wordID, reviewID, rating, false, today)
	if err != nil {
		return Reviewed{}, err
	}
	return Reviewed{DueOn: reviewed.DueOn.Format(time.DateOnly), Next: reviewed.nextReview(today)}, nil
}

func (s *Service) MarkKnown(ctx context.Context, wordID int64, reviewID uuid.UUID) error {
	today := s.dayOf(ctx)
	if err := s.store.introduce(ctx, wordID, today); err != nil {
		return err
	}
	_, err := s.store.review(ctx, wordID, reviewID, Easy, true, today)
	return err
}

func (s *Service) UndoReview(ctx context.Context, wordID int64, reviewID uuid.UUID) error {
	return s.store.undoReview(ctx, wordID, reviewID)
}

func (s *Service) SetTarget(ctx context.Context, day *time.Time) error {
	return s.store.setTarget(ctx, day)
}

func (s *Service) SetDaysPerWeek(ctx context.Context, count int) error {
	return s.store.setDaysPerWeek(ctx, count)
}

func (s *Service) SetReviewsPerRound(ctx context.Context, count int) error {
	return s.setAmount(ctx, reviewsPerRound, count)
}

func (s *Service) SetNewPerDay(ctx context.Context, count int) error {
	return s.setAmount(ctx, newPerDay, count)
}

func (s *Service) setAmount(ctx context.Context, name amount, count int) error {
	p, err := s.plan(ctx, s.Today())
	if err != nil {
		return err
	}
	if p.isFinished() || p.changesTomorrow() {
		return s.store.setAmountFromTomorrow(ctx, name, count, p.today)
	}
	return s.store.setAmount(ctx, name, count, p.today)
}

func (s *Service) AddExtraWords(ctx context.Context, count int) error {
	p, err := s.plan(ctx, s.Today())
	if err != nil {
		return err
	}
	return s.store.addExtraWords(ctx, p.today, count, p.newGoal)
}

func (s *Service) DropExtraWords(ctx context.Context) error {
	return s.AddExtraWords(ctx, 0)
}

func (s *Service) Sections(ctx context.Context) ([]SectionProgress, error) {
	var sections []book.Section
	var standings standings
	err := concurrent.Run(ctx,
		concurrent.Into(&sections, s.book.Sections),
		concurrent.Into(&standings, s.standings),
	)
	if err != nil {
		return nil, err
	}
	progress := make([]SectionProgress, 0, len(sections))
	for _, section := range sections {
		item := SectionProgress{Section: section, WordCount: len(section.WordIDs)}
		for _, id := range section.WordIDs {
			_, isIntroduced := standings.cards[id]
			item.IsTaught = item.IsTaught || isIntroduced && !standings.known[id]
			switch status(standings.cards, id) {
			case "firm":
				item.FirmCount++
				item.LearnedCount++
			case "learning":
				item.LearnedCount++
			default:
				if standings.postponed[id] {
					item.LaterCount++
				}
			}
		}
		item.IsTaught = item.IsTaught || item.LearnedCount == item.WordCount
		progress = append(progress, item)
	}
	return progress, nil
}

func (s *Service) Section(ctx context.Context, id int64) (SectionDetail, error) {
	sections, err := s.book.Sections(ctx)
	if err != nil {
		return SectionDetail{}, err
	}
	for _, section := range sections {
		if section.ID != id {
			continue
		}
		var words []book.Word
		var standings standings
		err := concurrent.Run(ctx,
			concurrent.IntoWith(&words, s.book.Words, section.WordIDs),
			concurrent.Into(&standings, s.standings),
		)
		if err != nil {
			return SectionDetail{}, err
		}
		detail := SectionDetail{Section: section}
		for _, word := range words {
			detail.Words = append(detail.Words, standings.of(word))
		}
		return detail, nil
	}
	return SectionDetail{}, fmt.Errorf("section %d: %w", id, ErrNotFound)
}

func (s *Service) Search(ctx context.Context, text string) (SearchResults, error) {
	var found SearchResults
	err := concurrent.Run(ctx,
		func(ctx context.Context) (err error) {
			found.Words, found.Similar, err = s.searchWords(ctx, text)
			return err
		},
		concurrent.IntoWith(&found.Passages, s.book.Passages, text),
	)
	if err != nil {
		return SearchResults{}, err
	}
	return found, nil
}

func (s *Service) searchWords(ctx context.Context, text string) (words []SearchResult, similar bool, err error) {
	ids, err := s.book.Search(ctx, text, searchLimit)
	if err != nil {
		return nil, false, err
	}
	if len(ids) == 0 {
		if ids, err = s.book.Similar(ctx, text); err != nil {
			return nil, false, err
		}
		similar = len(ids) > 0
	}
	words, err = s.searchResults(ctx, text, ids)
	return words, similar, err
}

type ReadingTitle struct {
	book.ReadingTitle
	ForgottenCount int `json:"forgottenCount"`
	WordsLeft      int `json:"wordsLeft"`
}

func (s *Service) forgottenForStories(ctx context.Context) ([]forgotten, error) {
	return s.store.forgottenSince(ctx, s.forgottenLatelySince(), forgottenForStories)
}

func (s *Service) Readings(ctx context.Context) ([]ReadingTitle, error) {
	var titles []book.ReadingTitle
	var forgotten []forgotten
	var wordPages []int
	err := concurrent.Run(ctx,
		concurrent.Into(&titles, s.book.Readings),
		concurrent.Into(&forgotten, s.forgottenForStories),
		concurrent.Into(&wordPages, s.store.pagesNotLearned),
	)
	if err != nil {
		return nil, err
	}
	ids := make([]int64, 0, len(forgotten))
	for _, word := range forgotten {
		ids = append(ids, word.WordID)
	}
	counts, err := s.book.CountInUnfinishedStories(ctx, ids)
	if err != nil {
		return nil, err
	}
	readings := make([]ReadingTitle, 0, len(titles))
	for _, title := range titles {
		reading := ReadingTitle{ReadingTitle: title, ForgottenCount: counts[title.ID]}
		if title.Extra {
			reading.WordsLeft, _ = slices.BinarySearch(wordPages, title.Page+1)
		}
		readings = append(readings, reading)
	}
	return readings, nil
}

func (s *Service) forgottenLatelySince() time.Time {
	return s.Today().AddDate(0, 0, 1-recentDays)
}

func (s *Service) ReadingWords(ctx context.Context, readingID int64) ([]ReadingWord, error) {
	var words []book.Word
	var standings standings
	var forgotten []string
	err := concurrent.Run(ctx,
		concurrent.IntoWith(&words, s.wordsOfReading, readingID),
		concurrent.Into(&standings, s.standings),
		concurrent.IntoWith(&forgotten, s.store.headwordsForgottenSince, s.forgottenLatelySince()),
	)
	if err != nil {
		return nil, err
	}
	results := make([]ReadingWord, 0, len(words))
	for _, word := range words {
		isForgotten := slices.Contains(forgotten, strings.ToLower(word.Headword))
		results = append(results, ReadingWord{WordProgress: standings.of(word), ForgottenLately: isForgotten})
	}
	return results, nil
}

func (s *Service) wordsOfReading(ctx context.Context, readingID int64) ([]book.Word, error) {
	ids, err := s.book.ReadingWordIDs(ctx, readingID)
	if err != nil {
		return nil, err
	}
	return s.book.Words(ctx, ids)
}

func (s *Service) searchResults(ctx context.Context, text string, ids []int64) ([]SearchResult, error) {
	var words []book.Word
	var sections []book.Section
	var standings standings
	err := concurrent.Run(ctx,
		concurrent.IntoWith(&words, s.book.Words, ids),
		concurrent.Into(&sections, s.book.Sections),
		concurrent.Into(&standings, s.standings),
	)
	if err != nil {
		return nil, err
	}
	sectionOf := make(map[int64]book.Section, len(sections))
	for _, section := range sections {
		sectionOf[section.ID] = section
	}
	results := make([]SearchResult, 0, len(words))
	for _, word := range words {
		results = append(results, SearchResult{
			WordProgress: standings.of(word),
			Affix:        sectionOf[word.SectionID].Affix,
			Part:         sectionOf[word.SectionID].Part,
			Via:          word.RelatedMatch(text),
		})
	}
	return results, nil
}

type standings struct {
	cards     map[int64]card
	known     map[int64]bool
	postponed map[int64]bool
	elsewhere map[int64]learnedBefore
	today     time.Time
}

func (s *Service) standings(ctx context.Context) (standings, error) {
	found := standings{today: s.Today()}
	err := concurrent.Run(ctx,
		concurrent.Into(&found.cards, s.store.cards),
		concurrent.Into(&found.known, s.store.knownWordIDs),
		concurrent.Into(&found.postponed, s.store.postponedWordIDs),
		concurrent.Into(&found.elsewhere, s.store.learnedBefore),
	)
	return found, err
}

func (s standings) of(word book.Word) WordProgress {
	word.MixUps = mixUpsMet(word, s.cards)
	progress := WordProgress{Word: word, Status: status(s.cards, word.ID), Known: s.known[word.ID], Postponed: s.postponed[word.ID]}
	_, progress.LearnedElsewhere = s.elsewhere[word.ID]
	if card, isIntroduced := s.cards[word.ID]; isIntroduced {
		days := max(0, daysBetween(s.today, card.DueOn))
		progress.DueInDays = &days
		progress.FirstTomorrow = days == 1 && card.isPromised()
	}
	return progress
}

func mixUpsMet(word book.Word, cards map[int64]card) []book.MixUp {
	return slices.DeleteFunc(slices.Clone(word.MixUps), func(mixUp book.MixUp) bool {
		return !slices.ContainsFunc(mixUp.Others, func(other book.MixedUpWord) bool {
			return slices.ContainsFunc(other.WordIDs, func(id int64) bool { return status(cards, id) != "new" })
		})
	})
}

func status(cards map[int64]card, wordID int64) string {
	c, known := cards[wordID]
	switch {
	case !known || c.LastReviewedOn == nil:
		return "new"
	case c.Stability >= firmStability:
		return "firm"
	default:
		return "learning"
	}
}

func (s *Service) ReviewByTomorrow(ctx context.Context, wordIDs []int64) error {
	return s.store.markUnsure(ctx, wordIDs, s.Today())
}

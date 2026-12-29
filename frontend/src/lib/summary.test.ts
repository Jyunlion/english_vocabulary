import { expect, test } from 'vitest'
import { describeCatchingUp, describeBacklog, describeFirstWeek, describeLaterReviews, describeMissed, describePlan, describeRecalledAgain, describeRecentGains, describeReturn, describeTomorrow, finishForecasts, looksBackToday, moreReviews, overcomeWords, type Summary, wordsLeft } from './summary'

const base = { date: '2026-12-22', newPerDay: 10, daysToFinish: 9, notIntroduced: 100 } as Summary

test('the finish date counts the days after today', () => {
  const finish = (daysToFinish: number) => finishForecasts({ ...base, daysToFinish, daysToFinishAtPace: daysToFinish })
  expect(finish(9)).toEqual([{ finish: '2026 年 12 月下旬', basis: '每天都做完的話' }])
  expect(finish(10)[0].finish).toBe('2027 年 1 月上旬')
  expect(finish(21)[0].finish).toBe('2027 年 1 月中旬')
  expect(finish(1095)[0].finish).toBe('三年以上')
})

test('there is no finish date without new words', () => {
  expect(finishForecasts({ ...base, newPerDay: 0 })).toEqual([])
  expect(finishForecasts({ ...base, notIntroduced: 0 })).toEqual([])
})

test('the recent pace replaces the plan when the two differ, unless days a week were chosen', () => {
  const atPace = (daysToFinishAtPace: number, more: Partial<Summary> = {}) => finishForecasts({ ...base, daysToFinishAtPace, ...more }).map(({ finish }) => finish)
  expect(finishForecasts({ ...base, daysToFinishAtPace: 45 })).toEqual([{ finish: '2027 年 2 月上旬', basis: '照最近的步調' }])
  expect(atPace(76)).toEqual(['2027 年 3 月前後'])
  expect(atPace(480)).toEqual(['2028 年初'])
  expect(atPace(619)).toEqual(['2028 年底'])
  expect(atPace(45, { daysToFinish: 42 })).toEqual(['2027 年 2 月上旬'])
  expect(finishForecasts({ ...base, daysToFinish: 63, daysToFinishAtPace: 69 })).toEqual([{ finish: '2027 年 3 月上旬', basis: '照最近的步調' }])
  expect(finishForecasts({ ...base, daysToFinishAtPace: 1095 })).toEqual([
    { finish: '三年以上', basis: '照最近的步調' },
    { finish: '2026 年 12 月下旬', basis: '每天都做完的話' },
  ])
  expect(finishForecasts({ ...base, daysToFinishAtPace: 480, daysToFinish: 900, daysPerWeek: 3 })).toEqual([
    { finish: '2029 年 6 月上旬', basis: '一週來 3 天、都做完的話' },
    { finish: '2028 年初', basis: '照最近的步調' },
  ])
})

test('more reviews per round are suggested when they save at least a month', () => {
  const slow = { ...base, reviewsPerRound: 40, daysToFinishAtPace: 553, daysSavedByReviews: 101 }
  expect(moreReviews(slow)).toEqual({ reviewsPerRound: 50, saved: '3 個半月' })
  expect(moreReviews({ ...slow, activeLately: 20, unfinishedLately: 8 })).toBeNull()
  expect(moreReviews({ ...slow, daysSavedByReviews: 29 })).toBeNull()
  expect(moreReviews({ ...slow, daysSavedByReviews: 50 })).toBeNull()
  expect(moreReviews({ ...slow, daysSavedByReviews: undefined })).toBeNull()
})

test('the first round after a missed day explains why it is longer', () => {
  const missed = { ...base, reviewsDue: 25, reviewsInRound: 25, reviewedToday: 0, introducedToday: 0, days: [{ date: '2026-12-21', active: false }, { date: '2026-12-22', active: false }] }
  expect(describeReturn(missed)).toBe('沒來那幾天沒做的也在裡面，做完就跟上了。')
  expect(describeReturn({ ...missed, days: [{ date: '2026-12-20', active: true }, ...missed.days] })).toMatch(/^昨天沒做的/)
  expect(describeReturn({ ...missed, reviewedToday: 1 })).toBeNull()
  expect(describeReturn({ ...missed, days: [{ date: '2026-12-21', active: true }, missed.days[1]] })).toBeNull()
  const backlog = { ...missed, reviewsDue: 40, learnedCount: 300, days: Array.from({ length: 14 }, (_, index) => ({ date: '', active: index < 8 })) }
  expect(describeReturn(backlog)).toBe('先做五分鐘也有用。')
  expect(describeReturn({ ...backlog, days: backlog.days.map((day, index) => ({ ...day, active: index < 6 })) })).toBe('學過的 300 個都還留著，先做五分鐘也有用。')
})

test('a backlog says when it will be gone', () => {
  for (const daysToCatchUp of [undefined, 0, 10]) expect(describeCatchingUp({ ...base, daysToCatchUp })).toBe('其他的之後幾天會輪到。')
  expect(describeCatchingUp({ ...base, daysToCatchUp: 45 })).toBe('其他的之後會輪到，大約 1 個半月後就不會再積著。')
  expect(describeCatchingUp({ ...base, daysToCatchUp: 1095 })).toBe('其他的之後會輪到。')
})

test('the words left are told from halfway on', () => {
  expect(wordsLeft({ ...base, wordCount: 1898, learnedCount: 948 })).toBe(0)
  expect(wordsLeft({ ...base, wordCount: 1898, learnedCount: 1430 })).toBe(468)
})

test('gains are told over a month once there is one', () => {
  const gains = { ...base, date: '2026-12-22', weekLearned: 12, weekFirm: 4, monthLearned: 90, monthFirm: 60 }
  expect(describeRecentGains({ ...gains, startedOn: '2026-12-01' })).toBe('最近 7 天新學 12 個，記牢 4 個')
  expect(describeRecentGains({ ...gains, startedOn: '2026-10-01' })).toBe('最近 30 天新學 90 個，記牢 60 個')
  expect(describeRecentGains({ ...gains, startedOn: '2026-12-01', learnedCount: 12, weekFirm: 0 })).toBeNull()
})

test('words that used to be forgotten are named, the rest are counted', () => {
  const overcame = ['aa', 'bb', 'cc', 'dd', 'ee'].map((headword) => ({ headword, times: 3 }))
  expect(overcomeWords({ ...base, overcame })).toEqual({ named: ['aa', 'bb', 'cc'], others: 2 })
  expect(overcomeWords({ ...base, overcame: [] })).toBeNull()
})

test('the end of a round tells how many words missed last time came back', () => {
  expect(describeRecalledAgain({ ...base, recalledAgain: { asked: 5, recalled: 3 } })).toBe('上次忘了的 5 個，這次想起 3 個')
  expect(describeRecalledAgain({ ...base, recalledAgain: { asked: 5, recalled: 5 } })).toBe('上次忘了的 5 個，這次都想起來了')
  expect(describeRecalledAgain({ ...base, recalledAgain: { asked: 5, recalled: 0 } })).toBeNull()
  expect(describeRecalledAgain(base)).toBeNull()
})

test('words missed today are told apart by whether they came back', () => {
  expect(describeMissed({ ...base, recoveredToday: 3 })).toBe('多問幾次才想起 3 個')
  expect(describeMissed({ ...base, recoveredToday: 3, stillOutToday: 2 })).toBe('多問幾次才想起 3 個，2 個明天先問')
  expect(describeMissed({ ...base, stillOutToday: 2 })).toBe('2 個明天先問')
  expect(describeMissed(base)).toBeNull()
})

test('the first week is mentioned only when at least half of it is still known', () => {
  expect(describeFirstWeek({ learned: 70, reviewed: 58, remembered: 51 })).toBe('第一週學的 58 個，還記得 51 個')
  expect(describeFirstWeek({ learned: 58, reviewed: 58, remembered: 51 })).toBe('第一週學的 58 個，還記得 51 個')
  expect(describeFirstWeek({ learned: 70, reviewed: 58, remembered: 20 })).toBeNull()
  expect(describeFirstWeek(undefined)).toBeNull()
})

test('the end of a round looks back every seventh day of the first six weeks', () => {
  const days = Array.from({ length: 60 }, (_, index) => index + 1)
  expect(days.filter((activeDayCount) => looksBackToday({ ...base, activeDayCount }))).toEqual([8, 15, 22, 29, 36, 43])
})

test('a backlog still says how many new words come each day', () => {
  expect(describeBacklog({ ...base, extraWordsPaused: true, newPerDay: 10, newGoal: 3 })).toContain('複習變少以前，每天先學 3 個新單字')
  expect(describeBacklog({ ...base, extraWordsPaused: true, newPerDay: 10, newGoal: 10 })).toContain('每天仍有 10 個新單字')
  expect(describeBacklog({ ...base, extraWordsPaused: false, newGoal: 10 })).not.toContain('新單字')
})

test('after the last word the backlog says how soon it is gone and how light it gets', () => {
  const finished = { ...base, notIntroduced: 0, reviewsPerRound: 40, daysToCatchUp: 6, dueTomorrow: 138, finished: { date: '2026-12-22', activeDays: 371, steadyReviews: 18 } }
  expect(describeBacklog(finished)).toBe('可以休息了。其他的之後幾天會輪到。複習會越來越少，照推算兩三個月後每天大約 18 個。')
  expect(describeLaterReviews({ ...finished, reviewsPerRound: 15 })).toBeNull()
  expect(describeLaterReviews({ ...finished, date: '2027-03-21' })).toContain('越來越少')
  expect(describeLaterReviews({ ...finished, date: '2027-03-22' })).toBe('之後每天大約 18 個，就能一直記得整本書。')
  expect(describeTomorrow(finished)).toBe('明天要複習的有 138 個，先問最容易忘的 40 個。')
  expect(describeTomorrow({ ...finished, dueTomorrow: 7 })).toBe('明天複習 7 個。')
})

test('the plan names the days a week', () => {
  expect(describePlan({})).toBe('每天都做完')
  expect(describePlan({ daysPerWeek: 4 })).toBe('一週來 4 天、都做完')
})

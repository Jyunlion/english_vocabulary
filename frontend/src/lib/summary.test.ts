import { expect, test } from 'vitest'
import { cameBackAfterBreak, finishAtRecentPace, finishEstimate, isSlowedByReviews, type Summary } from './summary'

const base = { date: '2026-12-22', newPerDay: 10, daysToFinish: 9, notIntroduced: 100 } as Summary

test('the finish estimate counts the days after today', () => {
  expect(finishEstimate(base)).toBe('2026 年 12 月下旬')
  expect(finishEstimate({ ...base, daysToFinish: 10 })).toBe('2027 年 1 月上旬')
  expect(finishEstimate({ ...base, daysToFinish: 21 })).toBe('2027 年 1 月中旬')
})

test('there is no finish estimate without new words', () => {
  expect(finishEstimate({ ...base, newPerDay: 0 })).toBeNull()
  expect(finishEstimate({ ...base, notIntroduced: 0 })).toBeNull()
})

test('the finish at the recent pace is told when it is slower than planned', () => {
  const slower = { ...base, startedOn: '2026-10-01', introducedLately: 56 }
  expect(finishAtRecentPace(slower)).toEqual({ perDay: '2.0', finish: '2027 年 2 月上旬' })
  expect(finishAtRecentPace({ ...slower, daysToFinish: 45 })).toBeNull()
  expect(finishAtRecentPace({ ...slower, introducedLately: 0 })).toBeNull()
  expect(finishAtRecentPace({ ...slower, startedOn: '2026-12-12' })).toBeNull()
  expect(finishAtRecentPace({ ...slower, startedOn: '' })).toBeNull()
})

test('a finish well after the plain count is explained', () => {
  expect(isSlowedByReviews({ ...base, daysToFinish: 11 })).toBe(false)
  expect(isSlowedByReviews({ ...base, daysToFinish: 12 })).toBe(true)
  expect(isSlowedByReviews({ ...base, newPerDay: 0, daysToFinish: 0 })).toBe(false)
})

test('the first round after a missed day explains why it is longer', () => {
  const missed = { ...base, reviewsDue: 25, reviewsInRound: 25, reviewedToday: 0, introducedToday: 0, days: [{ date: '2026-12-21', active: false }, { date: '2026-12-22', active: false }] }
  expect(cameBackAfterBreak(missed)).toBe(true)
  expect(cameBackAfterBreak({ ...missed, reviewedToday: 1 })).toBe(false)
  expect(cameBackAfterBreak({ ...missed, days: [{ date: '2026-12-21', active: true }, missed.days[1]] })).toBe(false)
  expect(cameBackAfterBreak({ ...missed, reviewsDue: 40 })).toBe(false)
})

import { expect, test } from 'vitest'
import { cameBackAfterBreak, describeCatchingUp, finishAtRecentPace, finishEstimate, isSlowedByReviews, type Summary } from './summary'

const base = { date: '2026-12-22', newPerDay: 10, daysToFinish: 9, notIntroduced: 100 } as Summary

test('the finish estimate counts the days after today', () => {
  expect(finishEstimate(base)).toBe('大約 2026 年 12 月下旬學完')
  expect(finishEstimate({ ...base, daysToFinish: 10 })).toBe('大約 2027 年 1 月上旬學完')
  expect(finishEstimate({ ...base, daysToFinish: 21 })).toBe('大約 2027 年 1 月中旬學完')
})

test('there is no finish estimate without new words', () => {
  expect(finishEstimate({ ...base, newPerDay: 0 })).toBeNull()
  expect(finishEstimate({ ...base, notIntroduced: 0 })).toBeNull()
})

test('the finish at the recent pace is told when it is slower than planned', () => {
  const slower = { ...base, daysToFinishAtPace: 45 }
  expect(finishAtRecentPace(slower)).toBe('大約 2027 年 2 月上旬學完')
  expect(finishAtRecentPace({ ...slower, daysToFinish: 42 })).toBeNull()
  expect(finishAtRecentPace({ ...slower, newPerDay: 0 })).toBeNull()
  expect(finishAtRecentPace({ ...slower, daysToFinishAtPace: 1095 })).toBe('要三年以上才會學完')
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

test('a backlog says when it will be gone, and how to get there sooner', () => {
  const backlog = { ...base, reviewsPerRound: 40 }
  expect(describeCatchingUp(backlog)).toBe('其他的之後幾天會輪到，不用一次補完。')
  expect(describeCatchingUp({ ...backlog, daysToCatchUp: 0 })).toContain('大約 1 天後補完。')
  expect(describeCatchingUp({ ...backlog, daysToCatchUp: 45 })).toBe('其他的之後會輪到，不用一次補完；每天做一輪的話，大約 2027 年 2 月上旬補完，想快一點可以把每輪複習調多。')
  expect(describeCatchingUp({ ...backlog, daysToCatchUp: 45, reviewsPerRound: 50 })).toContain('上旬補完。')
  expect(describeCatchingUp({ ...backlog, daysToCatchUp: 1095 })).toContain('會一直有，想快一點可以把每輪複習調多。')
})

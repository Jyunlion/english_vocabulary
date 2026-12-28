import { expect, test } from 'vitest'
import type { Summary } from '@/lib/summary'
import { describeTarget, describeTimeLeft } from './finish-target'

const summary = { date: '2026-03-10', newPerDay: 10, wordCount: 1000, learnedCount: 650 }
const target = '2026-04-01'
const now = { count: 10, days: 60, learnedByTarget: 850 }

test('enough as it is', () => {
  expect(describeTarget({ newPerDay: [{ ...now, days: 15 }], reviewsPerRound: [] }, summary, target).text).toBe('照現在的個數，4/1 前學得完整本。')
})

test('names the smallest change that is enough', () => {
  const reviewsPerRound = [{ count: 40, days: 60 }, { count: 50, days: 21 }]
  expect(describeTarget({ newPerDay: [now, { count: 20, days: 20 }, { count: 30, days: 15 }], reviewsPerRound }, summary, target).text).toBe('照現在的個數，4/1 前大約學過 850 個，還差 150 個。每天新單字改成 20 個，就學得完整本。')
  expect(describeTarget({ newPerDay: [now], reviewsPerRound }, summary, target).text).toMatch(/每輪複習改成 50 個，就學得完整本。$/)
})

test('says why the days before the target add fewer words than planned', () => {
  const { text } = describeTarget({ newPerDay: [now], reviewsPerRound: [] }, { ...summary, learnedCount: 762 }, target)
  expect(text).toContain('還差 150 個。平均一天大約 4 個，沒有每天都學滿 10 個，因為複習變多時，新單字會先減少。')
})

test('offers the change it names', () => {
  expect(describeTarget({ newPerDay: [now, { count: 20, days: 20 }], reviewsPerRound: [] }, summary, target).change).toEqual({ newPerDay: 20 })
  expect(describeTarget({ newPerDay: [now], reviewsPerRound: [{ count: 50, days: 20 }] }, summary, target).change).toEqual({ reviewsPerRound: 50 })
  expect(describeTarget({ newPerDay: [now], reviewsPerRound: [] }, summary, target).change).toBeUndefined()
})

test('raises both amounts when one is not enough', () => {
  const both = { newPerDay: 20, reviewsPerRound: 50, days: 20 }
  const verdict = describeTarget({ newPerDay: [now], reviewsPerRound: [{ count: 50, days: 30 }], both }, summary, target)
  expect(verdict.text).toMatch(/還差 150 個。每天新單字改成 20 個、每輪複習改成 50 個，就學得完整本。$/)
  expect(verdict.change).toEqual({ newPerDay: 20, reviewsPerRound: 50 })
  expect(describeTarget({ newPerDay: [now], reviewsPerRound: [], both: { ...both, days: 40 } }, summary, target).text).toMatch(/調到最多，4\/1 前還是學不完整本，最早大約 4\/19 學完。$/)
})

test('the days left say whether the book can be finished', () => {
  const plan = { date: '2026-03-10', newPerDay: 10, notIntroduced: 300, daysToFinish: 15, daysToFinishAtPace: 20 } as Summary
  expect(describeTimeLeft(plan, target)).toBe('離 4/1 還有 22 天，照這樣學得完整本。')
  expect(describeTimeLeft({ ...plan, daysToFinishAtPace: 22 }, target)).toBe('離 4/1 還有 22 天，每天都做完就學得完整本。')
  expect(describeTimeLeft({ ...plan, daysToFinish: 22, daysToFinishAtPace: 30 }, target)).toContain('照現在的個數學不完整本')
  expect(describeTimeLeft({ ...plan, daysToFinishAtPace: 22, daysPerWeek: 4 }, target)).toBe('離 4/1 還有 22 天，一週來 4 天、都做完就學得完整本。')
  expect(describeTimeLeft({ ...plan, daysToFinish: 22, daysToFinishAtPace: 30, daysPerWeek: 4 }, target)).toContain('一週來 4 天，照現在的個數學不完整本')
  expect(describeTimeLeft({ ...plan, notIntroduced: 0 }, target)).toContain('整本都學過了')
  expect(describeTimeLeft({ ...plan, newPerDay: 0 }, target)).toBe('離 4/1 還有 22 天。')
  expect(describeTimeLeft(plan, '2027-03-31')).toBe('離 2027/3/31 還有 386 天，照這樣學得完整本。')
  expect(describeTimeLeft(plan, '')).toBeNull()
  expect(describeTimeLeft(plan, plan.date)).toBeNull()
  expect(describeTimeLeft(plan, '2026-03-08')).toMatch(/^3\/8 過了。/)
  expect(describeTimeLeft(plan, '2026-02-01')).toBeNull()
})

test('says so when no change is enough', () => {
  expect(describeTarget({ newPerDay: [now, { count: 20, days: 40 }], reviewsPerRound: [] }, summary, target).text).toMatch(/4\/1 前還是學不完整本，最早大約 4\/19 學完。$/)
  expect(describeTarget({ newPerDay: [{ ...now, days: 120 }], reviewsPerRound: [] }, summary, target).text).toMatch(/最早大約 2026 年 7 月上旬學完。$/)
  expect(describeTarget({ newPerDay: [{ ...now, days: 1095 }], reviewsPerRound: [] }, summary, target).text).toMatch(/4\/1 前還是學不完整本。$/)
})

test('an amount that never finishes is not suggested', () => {
  expect(describeTarget({ newPerDay: [{ count: 10, days: 40 }], reviewsPerRound: [{ count: 40, days: 0 }] }, { ...summary, newPerDay: 0 }, target).text).toBe('調到最多，4/1 前還是學不完整本，最早大約 4/19 學完。')
})

test('finishing on the very day is said as such', () => {
  expect(describeTarget({ newPerDay: [{ count: 10, days: 22 }], reviewsPerRound: [] }, { ...summary, date: '2026-03-10' }, '2026-04-01').text).toBe('調到最多，最早也要到 4/1 當天才學完。')
})

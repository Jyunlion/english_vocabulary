import { expect, test } from 'vitest'
import { describeTarget } from './finish-target'

const summary = { date: '2026-03-10', newPerDay: 10, wordCount: 1000 }
const target = '2026-04-01'
const now = { count: 10, days: 60, learnedByTarget: 850 }

test('enough as it is', () => {
  expect(describeTarget({ newPerDay: [{ ...now, days: 15 }], reviewsPerRound: [] }, summary, target).text).toBe('照現在的個數，4/1 前學得完整本。')
})

test('names the smallest change that is enough', () => {
  const reviewsPerRound = [{ count: 40, days: 60 }, { count: 50, days: 21 }]
  expect(describeTarget({ newPerDay: [now, { count: 20, days: 20 }, { count: 30, days: 15 }], reviewsPerRound }, summary, target).text).toBe('照現在的個數，4/1 前大約學過 850 個，還差 150 個。每天新單字改成 20 個就學得完整本。')
  expect(describeTarget({ newPerDay: [now], reviewsPerRound }, summary, target).text).toMatch(/每輪複習改成 50 個就學得完整本。$/)
})

test('offers the change it names', () => {
  expect(describeTarget({ newPerDay: [now, { count: 20, days: 20 }], reviewsPerRound: [] }, summary, target).change).toEqual({ newPerDay: 20 })
  expect(describeTarget({ newPerDay: [now], reviewsPerRound: [{ count: 50, days: 20 }] }, summary, target).change).toEqual({ reviewsPerRound: 50 })
  expect(describeTarget({ newPerDay: [now], reviewsPerRound: [] }, summary, target).change).toBeUndefined()
})

test('says so when no single change is enough', () => {
  expect(describeTarget({ newPerDay: [now, { count: 20, days: 40 }], reviewsPerRound: [] }, summary, target).text).toMatch(/4\/1 前還學不完整本，最早大約 4\/19 學完。$/)
  expect(describeTarget({ newPerDay: [{ ...now, days: 120 }], reviewsPerRound: [] }, summary, target).text).toMatch(/最早大約 2026 年 7 月上旬學完。$/)
  expect(describeTarget({ newPerDay: [{ ...now, days: 1095 }], reviewsPerRound: [] }, summary, target).text).toMatch(/4\/1 前還學不完整本。$/)
})

test('an amount that never finishes is not suggested', () => {
  expect(describeTarget({ newPerDay: [{ count: 10, days: 40 }], reviewsPerRound: [{ count: 40, days: 0 }] }, { ...summary, newPerDay: 0 }, target).text).toBe('只調其中一個個數，4/1 前還學不完整本，最早大約 4/19 學完。')
})

test('finishing on the very day is said as such', () => {
  expect(describeTarget({ newPerDay: [{ count: 10, days: 22 }], reviewsPerRound: [] }, { ...summary, date: '2026-03-10' }, '2026-04-01').text).toBe('只調其中一個個數，最早也要到 4/1 當天才學完。')
})

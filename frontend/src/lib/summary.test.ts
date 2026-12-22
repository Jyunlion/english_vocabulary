import { expect, test } from 'vitest'
import { finishAtRecentPace, finishEstimate, type Summary } from './summary'

const base = { date: '2026-12-22', newPerDay: 10, newInRound: 10, notIntroduced: 10 } as Summary

test('the finish estimate counts the days after today', () => {
  expect(finishEstimate(base)).toBe('2026 年 12 月下旬')
  expect(finishEstimate({ ...base, notIntroduced: 101 })).toBe('2027 年 1 月上旬')
  expect(finishEstimate({ ...base, newInRound: 0, notIntroduced: 201 })).toBe('2027 年 1 月中旬')
})

test('there is no finish estimate without new words', () => {
  expect(finishEstimate({ ...base, newPerDay: 0, newInRound: 0 })).toBeNull()
  expect(finishEstimate({ ...base, newInRound: 0, notIntroduced: 0 })).toBeNull()
})

test('the finish at the recent pace is told when it is slower than planned', () => {
  const slower = { ...base, startedOn: '2026-10-01', notIntroduced: 100, introducedLately: 56 }
  expect(finishAtRecentPace(slower)).toEqual({ perDay: '2.0', finish: '2027 年 2 月上旬' })
  expect(finishAtRecentPace({ ...slower, introducedLately: 240 })).toBeNull()
  expect(finishAtRecentPace({ ...slower, introducedLately: 0 })).toBeNull()
  expect(finishAtRecentPace({ ...slower, startedOn: '2026-12-12' })).toBeNull()
  expect(finishAtRecentPace({ ...slower, startedOn: '' })).toBeNull()
})

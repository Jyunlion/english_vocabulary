import { expect, test } from 'vitest'
import { daysOf, monthTitle, neighborMonth } from './months'

test('a month starts on its weekday and has all its days', () => {
  const { blanks, dates } = daysOf('2028-02')
  expect(blanks).toBe(2)
  expect(dates).toHaveLength(29)
  expect(dates.at(-1)).toBe('2028-02-29')
})

test('months continue across years', () => {
  expect(neighborMonth('2026-12', 1)).toBe('2027-01')
  expect(neighborMonth('2026-01', -1)).toBe('2025-12')
  expect(monthTitle('2026-01')).toBe('2026 年 1 月')
})

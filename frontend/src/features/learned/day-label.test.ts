import { expect, test } from 'vitest'
import { dayLabel, shortDayLabel } from './day-label'

test('recent days are named relative to the study day', () => {
  expect(dayLabel('2027-01-01', '2027-01-01')).toBe('今天')
  expect(dayLabel('2026-12-31', '2027-01-01')).toBe('昨天')
  expect(dayLabel('2026-12-30', '2027-01-01')).toBe('12 月 30 日（三）')
})

test('a day from long ago says which year it was', () => {
  expect(dayLabel('2026-03-10', '2027-01-01')).toBe('3 月 10 日（二）')
  expect(dayLabel('2026-02-10', '2027-01-01')).toBe('2026 年 2 月 10 日（二）')
})

test('a narrow place gets a short date', () => {
  expect(shortDayLabel('2026-12-31', '2027-01-01')).toBe('昨天')
  expect(shortDayLabel('2026-12-05', '2027-01-01')).toBe('12/5')
})

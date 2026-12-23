import { expect, test } from 'vitest'
import { dayLabel } from './day-label'

test('recent days are named relative to the study day', () => {
  expect(dayLabel('2027-01-01', '2027-01-01')).toBe('今天')
  expect(dayLabel('2026-12-31', '2027-01-01')).toBe('昨天')
  expect(dayLabel('2026-12-30', '2027-01-01')).toBe('12 月 30 日（三）')
})

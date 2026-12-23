import { afterEach, expect, test, vi } from 'vitest'
import { keep, kept, studyDay } from './kept-today'

afterEach(() => {
  vi.useRealTimers()
  localStorage.clear()
})

test('a study day starts at four in the morning', () => {
  expect(studyDay(new Date(2026, 2, 5, 3, 59))).toBe('2026-03-04')
  expect(studyDay(new Date(2026, 2, 5, 4, 0))).toBe('2026-03-05')
})

test('something kept for tomorrow is only there tomorrow', () => {
  vi.useFakeTimers({ now: new Date(2026, 2, 5, 12) })
  keep('round', 'next', '2026-03-06')
  expect(kept('round')).toBeNull()
  vi.setSystemTime(new Date(2026, 2, 6, 8))
  expect(kept('round')).toBe('next')
  vi.setSystemTime(new Date(2026, 2, 7, 8))
  expect(kept('round')).toBeNull()
})

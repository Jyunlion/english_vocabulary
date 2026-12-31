import { afterEach, expect, test, vi } from 'vitest'
import { describeDayStart, forgetKept, keep, kept, rememberTimeZone, studyDay } from './kept-today'

afterEach(() => {
  vi.useRealTimers()
  localStorage.clear()
})

test('a study day starts at four in the morning', () => {
  expect(studyDay(new Date(2026, 2, 5, 3, 59))).toBe('2026-03-04')
  expect(studyDay(new Date(2026, 2, 5, 4, 0))).toBe('2026-03-05')
})

test('the study day follows the time zone of the website, wherever the phone is', () => {
  const evening = new Date('2026-03-04T19:59:00Z')
  rememberTimeZone('Asia/Taipei')
  expect(studyDay(evening)).toBe('2026-03-04')
  expect(studyDay(new Date('2026-03-04T20:00:00Z'))).toBe('2026-03-05')
  rememberTimeZone('America/New_York')
  expect(studyDay(new Date('2026-03-04T20:00:00Z'))).toBe('2026-03-04')
})

test('an unknown time zone falls back to the clock of the phone', () => {
  rememberTimeZone('Asia/Taipei')
  rememberTimeZone('Nowhere/City')
  expect(studyDay(new Date(2026, 2, 5, 3, 59))).toBe('2026-03-04')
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

test('the day change is told around four in the morning only', () => {
  const at = (hour: number) => new Date(2026, 2, 5, hour, 30)
  expect(describeDayStart(true, at(0))).toBe('凌晨 4 點以後才算新的一天。')
  expect(describeDayStart(true, at(4))).toBe('過了凌晨 4 點，已經算新的一天。')
  expect(describeDayStart(false, at(4))).toBeNull()
  for (const hour of [6, 23]) expect(describeDayStart(true, at(hour))).toBeNull()
})

test('words from an exercise do not stay on the device after signing out', () => {
  keep('passage-gaps', { 3: { options: [['pen', 'desk']] } })
  forgetKept()
  expect(localStorage.getItem('passage-gaps')).toBeNull()
})

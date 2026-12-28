import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { isPlausible, startReadingClock } from './reading-clock'

beforeEach(() => {
  localStorage.clear()
  vi.useFakeTimers()
})

afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

const minute = 60_000

function scrollAfter(ms: number) {
  vi.advanceTimersByTime(ms)
  window.dispatchEvent(new Event('scroll'))
}

test('reading time leaves out a phone put down halfway and goes on after coming back', () => {
  const first = startReadingClock(1)
  scrollAfter(minute)
  scrollAfter(30 * minute)
  first.stop()
  vi.advanceTimersByTime(24 * 60 * minute)
  const second = startReadingClock(1)
  scrollAfter(minute)
  expect(second.finish()).toBe(60 + 90 + 60)
  second.stop()
  expect(startReadingClock(1).finish()).toBe(0)
})

test('time in another app is not reading time', () => {
  const clock = startReadingClock(1)
  scrollAfter(minute)
  const hidden = vi.spyOn(document, 'hidden', 'get').mockReturnValue(true)
  document.dispatchEvent(new Event('visibilitychange'))
  vi.advanceTimersByTime(minute)
  hidden.mockReturnValue(false)
  document.dispatchEvent(new Event('visibilitychange'))
  scrollAfter(minute)
  expect(clock.finish()).toBe(120)
})

test('a text skipped to its end gives no speed', () => {
  expect(isPlausible(200, 0)).toBe(false)
  expect(isPlausible(200, 5)).toBe(false)
  expect(isPlausible(200, 120)).toBe(true)
  expect(isPlausible(200, 3600)).toBe(false)
})

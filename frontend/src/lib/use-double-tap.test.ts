import { renderHook } from '@testing-library/react'
import type { MouseEvent } from 'react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { useDoubleTap } from './use-double-tap'

const tap = { detail: 1 } as MouseEvent
const enterKey = { detail: 0 } as MouseEvent

beforeEach(() => {
  vi.useFakeTimers()
  vi.advanceTimersByTime(10_000)
})
afterEach(() => void vi.useRealTimers())

test('the second half of a double tap does not press what the first half brought up', () => {
  const { result, rerender } = renderHook(({ shown }) => useDoubleTap(shown), { initialProps: { shown: 'question' } })
  vi.advanceTimersByTime(1000)
  document.body.click()
  rerender({ shown: 'answer' })
  vi.advanceTimersByTime(300)
  expect(result.current(tap)).toBe(true)
  expect(result.current(enterKey)).toBe(false)
  vi.advanceTimersByTime(100)
  expect(result.current(tap)).toBe(false)
})

test('the first tap on a page that has just loaded counts', () => {
  vi.advanceTimersByTime(60_000)
  const { result } = renderHook(() => useDoubleTap('question'))
  expect(result.current(tap)).toBe(false)
})

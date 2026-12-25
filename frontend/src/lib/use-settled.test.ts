import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { useSettled, type Loading } from './use-settled'

const loading: Loading = { isPending: true, fetchStatus: 'fetching' }
const loaded: Loading = { isPending: false, fetchStatus: 'idle' }
const offline: Loading = { isPending: true, fetchStatus: 'paused' }

beforeEach(() => void vi.useFakeTimers())
afterEach(() => void vi.useRealTimers())

test('a page waits until everything on it has loaded and then stays', () => {
  const { result, rerender } = renderHook(({ queries }) => useSettled(queries), { initialProps: { queries: [loaded, loading] } })
  expect(result.current).toBe(false)
  rerender({ queries: [loaded, loaded] })
  expect(result.current).toBe(true)
  rerender({ queries: [loaded, loading] })
  expect(result.current).toBe(true)
})

test('a slow or missing part does not hold the page back', () => {
  expect(renderHook(() => useSettled([loaded, offline])).result.current).toBe(true)
  const { result } = renderHook(() => useSettled([loading]))
  expect(result.current).toBe(false)
  act(() => void vi.advanceTimersByTime(1000))
  expect(result.current).toBe(true)
})

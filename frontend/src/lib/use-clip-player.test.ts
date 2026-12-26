import { act, renderHook, waitFor } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'
import { useClipPlayer } from './use-clip-player'

vi.mock('./audio-cache', () => ({
  markListening: () => undefined,
  loadRecording: () => Promise.resolve({ samples: new Int16Array(32_000), sampleRate: 32_000 }),
}))

afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

test('the first recording waits until the unlocking silence has ended', async () => {
  const played: HTMLMediaElement[] = []
  vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => undefined)
  vi.spyOn(HTMLMediaElement.prototype, 'play').mockImplementation(function (this: HTMLMediaElement) {
    played.push(this)
    return Promise.resolve()
  })
  URL.createObjectURL = vi.fn(() => 'blob:sound')
  URL.revokeObjectURL = vi.fn()

  const { result } = renderHook(() => useClipPlayer())
  act(() => void result.current.play(1, { start: 0, end: 0.5 }))
  await act(() => new Promise((resolve) => setTimeout(resolve, 50)))
  expect(played).toHaveLength(1)

  act(() => void played[0].dispatchEvent(new Event('ended')))
  await waitFor(() => expect(played).toHaveLength(2))
})

test('a player that never moves is replaced once, and then the listener is told', async () => {
  const { played } = stuckPlayers(() => 0)
  const { result } = renderHook(() => useClipPlayer())

  act(() => void result.current.play(1, { start: 0, end: 0.5 }))
  await act(() => vi.advanceTimersByTimeAsync(2500))
  expect(new Set(played.slice(-2)).size).toBe(2)
  expect(result.current.failure).toBeNull()

  await act(() => vi.advanceTimersByTimeAsync(2000))
  expect(result.current.failure).toMatch('沒有聲音')
  expect(result.current.playing).toBeNull()
})

test('a player that moves is left alone', async () => {
  const { played } = stuckPlayers(() => 0.3)
  const { result } = renderHook(() => useClipPlayer())

  act(() => void result.current.play(1, { start: 0, end: 0.5 }))
  await act(() => vi.advanceTimersByTimeAsync(500))
  const started = played.length
  await act(() => vi.advanceTimersByTimeAsync(5000))
  expect(played).toHaveLength(started)
  expect(result.current.failure).toBeNull()
})

function stuckPlayers(currentTime: () => number) {
  const played: HTMLMediaElement[] = []
  vi.useFakeTimers()
  vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => undefined)
  vi.spyOn(HTMLMediaElement.prototype, 'paused', 'get').mockReturnValue(false)
  vi.spyOn(HTMLMediaElement.prototype, 'currentTime', 'get').mockImplementation(currentTime)
  vi.spyOn(HTMLMediaElement.prototype, 'play').mockImplementation(function (this: HTMLMediaElement) {
    played.push(this)
    return Promise.resolve()
  })
  URL.createObjectURL = vi.fn(() => 'blob:sound')
  URL.revokeObjectURL = vi.fn()
  return { played }
}

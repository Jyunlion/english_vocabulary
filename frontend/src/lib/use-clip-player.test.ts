import { act, renderHook, waitFor } from '@testing-library/react'
import { expect, test, vi } from 'vitest'
import { useClipPlayer } from './use-clip-player'

vi.mock('./audio-cache', () => ({
  markListening: () => undefined,
  loadRecording: () => Promise.resolve({ samples: new Int16Array(32_000), sampleRate: 32_000 }),
}))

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

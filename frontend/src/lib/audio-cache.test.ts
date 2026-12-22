import { expect, test, vi } from 'vitest'
import { audioSource, markListening, preloadAudio } from './audio-cache'

test('upcoming audio is loaded once, and only for someone who listens', async () => {
  const fetched = vi.fn(async () => new Response('ID3'))
  vi.stubGlobal('fetch', fetched)
  URL.createObjectURL = () => `blob:${fetched.mock.calls.length}`
  URL.revokeObjectURL = vi.fn()

  await preloadAudio([1], false)
  expect(fetched).not.toHaveBeenCalled()
  expect(audioSource(1)).toBe('/api/audio/1')

  markListening()
  await vi.waitFor(() => expect(audioSource(1)).toBe('blob:1'))
  await preloadAudio([1, 1, 2], false)
  await preloadAudio([1, 2], false)
  expect(fetched).toHaveBeenCalledTimes(2)
  expect(audioSource(1)).toBe('blob:1')

  await preloadAudio([3, 4, 5, 6, 7, 8, 9], false)
  expect(audioSource(1)).toBe('/api/audio/1')
  expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:1')
  vi.unstubAllGlobals()
})

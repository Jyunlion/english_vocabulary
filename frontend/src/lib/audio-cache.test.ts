import { afterEach, expect, test, vi } from 'vitest'
import { isStored, loadRecording, markListening, preloadAudio } from './audio-cache'

afterEach(() => {
  vi.unstubAllGlobals()
  localStorage.clear()
})

test('upcoming audio is loaded once, and only for someone who listens', async () => {
  const fetched = vi.fn(async () => new Response('ID3'))
  vi.stubGlobal('fetch', fetched)
  vi.stubGlobal(
    'OfflineAudioContext',
    class {
      decodeAudioData = async () => ({ numberOfChannels: 1, length: 2, sampleRate: 10, getChannelData: () => [0, 0.5] })
    },
  )

  await preloadAudio([1], false)
  expect(fetched).not.toHaveBeenCalled()

  markListening()
  expect((await loadRecording(1)).samples).toHaveLength(2)
  await preloadAudio([1, 1, 2], false)
  await preloadAudio([1, 2], false)
  expect(fetched).toHaveBeenCalledTimes(2)

  await preloadAudio([3, 4, 5, 6, 7, 8, 9], false)
  expect(fetched).toHaveBeenCalledTimes(9)
  await loadRecording(1)
  expect(fetched).toHaveBeenCalledTimes(10)
})

test('a recording that failed to load is tried again', async () => {
  const fetched = vi.fn(async () => new Response(null, { status: 503 }))
  vi.stubGlobal('fetch', fetched)
  await expect(loadRecording(20)).rejects.toThrow()
  await expect(loadRecording(20)).rejects.toThrow()
  expect(fetched).toHaveBeenCalledTimes(2)
})

test('someone who listened within the last week gets the next words ready from the start', async () => {
  const dayMs = 24 * 60 * 60 * 1000
  const requestsAfter = async (days: number) => {
    localStorage.setItem('listened-at', String(Date.now() - days * dayMs))
    vi.resetModules()
    const fetched = vi.fn(async () => new Response(null, { status: 503 }))
    vi.stubGlobal('fetch', fetched)
    const reopened = await import('./audio-cache')
    await reopened.preloadAudio([1], false)
    return fetched.mock.calls.length
  }
  expect(await requestsAfter(1)).toBe(1)
  expect(await requestsAfter(8)).toBe(0)
})

test('without the site, a copy left on the device still plays', async () => {
  const kept = new Set(['/api/audio/30'])
  vi.stubGlobal('fetch', async (path: string, { cache }: RequestInit) => {
    if (cache === 'only-if-cached') return new Response('ID3', { status: kept.has(path) ? 200 : 504 })
    throw new TypeError('offline')
  })
  vi.stubGlobal(
    'OfflineAudioContext',
    class {
      decodeAudioData = async () => ({ numberOfChannels: 1, length: 2, sampleRate: 10, getChannelData: () => [0, 0.5] })
    },
  )
  expect(await isStored(30)).toBe(true)
  expect(await isStored(31)).toBe(false)
  expect((await loadRecording(30)).samples).toHaveLength(2)
  await expect(loadRecording(31)).rejects.toMatchObject({ status: 0 })
})

import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { deviceBackup, forgetDeviceBackup, renewDeviceBackup } from './device-backup'

const now = new Date('2026-03-10T08:00:00Z')
let onServer: { createdAt: string; cards: { lastReviewedOn: string | null }[] }

function progress(createdAt: string, learned: number) {
  return { createdAt, cards: Array.from({ length: learned }, () => ({ lastReviewedOn: '2026-03-01' })) }
}

beforeEach(() => {
  const stored = new Map<string, Response>()
  const cache = { put: async (key: string, response: Response) => void stored.set(key, response) }
  vi.stubGlobal('caches', { open: async () => cache, match: async (key: string) => stored.get(key)?.clone(), delete: async () => stored.clear() })
  vi.stubGlobal('fetch', async () => new Response(JSON.stringify(onServer)))
  vi.useFakeTimers({ now, toFake: ['Date'] })
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

test('a copy is kept once a week', async () => {
  onServer = progress('2026-03-10T08:00:00Z', 5)
  expect(await renewDeviceBackup()).toBe(true)
  onServer = progress('2026-03-16T08:00:00Z', 9)
  vi.setSystemTime('2026-03-16T08:00:00Z')
  expect(await renewDeviceBackup()).toBe(false)
  vi.setSystemTime('2026-03-17T08:00:00Z')
  expect(await renewDeviceBackup()).toBe(true)
  expect((await deviceBackup())?.learnedCount).toBe(9)
})

test('progress lost on the server does not replace the copy', async () => {
  onServer = progress('2026-03-10T08:00:00Z', 5)
  await renewDeviceBackup()
  onServer = progress('2026-04-10T08:00:00Z', 1)
  vi.setSystemTime('2026-04-10T08:00:00Z')
  expect(await renewDeviceBackup()).toBe(false)
  expect((await deviceBackup())?.learnedCount).toBe(5)
})

test('nothing is left after it is forgotten', async () => {
  onServer = progress('2026-03-10T08:00:00Z', 5)
  await renewDeviceBackup()
  await forgetDeviceBackup()
  expect(await deviceBackup()).toBeNull()
})

import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { renderHook, waitFor } from '@testing-library/react'
import type { ReactNode } from 'react'
import { beforeEach, expect, test, vi } from 'vitest'
import { useSection } from '@/features/book/api'
import { useUnlearnedWords } from '@/features/book/known-words'
import { renewOfflineCopy, useOfflineCopy } from '@/features/book/offline-copy'
import { useLastImport } from '@/lib/content-revision'
import { forgetCopies, saveCopy } from '@/lib/copies'
import { forgetDeviceBackup, renewDeviceBackup } from '@/lib/device-backup'
import { studyDay } from '@/lib/kept-today'
import { replies, section, word } from './app-test-kit'

const unreachable = [{ status: 503, body: { detail: '暫時沒有回應。' } }]
const studied = (status: string) => ({ ...word, affix: 're-', via: null, status, known: false, dueInDays: null })
const sectionOf = (status: string) => ({ ...section, words: [studied(status)] })
const everything = (status: string) => ({ content: 'a', words: [studied(status)], readings: [] })

let stored: Map<string, Response>

beforeEach(() => {
  stored = new Map()
  const cache = { put: async (key: string, response: Response) => void stored.set(key, response), delete: async (key: string) => stored.delete(key) }
  vi.stubGlobal('caches', { open: async () => cache, match: async (key: string) => stored.get(key)?.clone(), delete: async () => stored.clear() })
})

function keptByOldVersion(path: string, value: unknown, day: string) {
  stored.set(`/copies${path}`, new Response(JSON.stringify(value), { headers: { 'X-Saved-On': day } }))
}

function wrapper({ children }: { children: ReactNode }) {
  return <QueryClientProvider client={new QueryClient()}>{children}</QueryClientProvider>
}

function holdAnswers() {
  const send = window.fetch
  let release: () => void = () => undefined
  const held = new Promise<void>((resolve) => (release = resolve))
  const asked = vi.fn()
  vi.stubGlobal('fetch', async (url: string, init?: RequestInit) => {
    asked()
    await held
    return send(url, init)
  })
  return { asked, release: () => release() }
}

const settled = () => new Promise((resolve) => setTimeout(resolve, 20))

async function statusShownOffline() {
  replies['GET /api/sections/1'] = unreachable
  const { result } = renderHook(() => useSection('1'), { wrapper })
  await waitFor(() => expect(result.current.isSuccess).toBe(true))
  return result.current.data?.words[0].status
}

test('without a connection a page opened long ago shows the progress saved today', async () => {
  await saveCopy('/sections', { sections: [section] })
  keptByOldVersion('/sections/1', sectionOf('new'), '2026-02-01')
  keptByOldVersion('/offline-copy', everything('firm'), '2026-03-10')
  expect(await statusShownOffline()).toBe('firm')
})

test('a page opened after everything was saved today is shown as it was opened', async () => {
  await saveCopy('/sections', { sections: [section] })
  await saveCopy('/offline-copy', everything('new'), studyDay(), Date.now() - 1000)
  await saveCopy('/sections/1', sectionOf('firm'))
  expect(await statusShownOffline()).toBe('firm')
})

test('everything saved again later on the same day wins over a page opened before', async () => {
  await saveCopy('/sections', { sections: [section] })
  await saveCopy('/sections/1', sectionOf('new'), studyDay(), Date.now() - 1000)
  await saveCopy('/offline-copy', everything('firm'))
  expect(await statusShownOffline()).toBe('firm')
})

test('copies of the same day from the version before keep the opened page', async () => {
  await saveCopy('/sections', { sections: [section] })
  keptByOldVersion('/sections/1', sectionOf('firm'), '2026-03-10')
  keptByOldVersion('/offline-copy', everything('new'), '2026-03-10')
  expect(await statusShownOffline()).toBe('firm')
})

test.each([
  ['everything', () => renewOfflineCopy()],
  ['everything of the day', () => renderHook(() => useOfflineCopy(true), { wrapper })],
  ['the last import', () => renderHook(() => useLastImport(), { wrapper })],
  ['the words not learned yet', () => renderHook(() => useUnlearnedWords(), { wrapper })],
])('an answer about %s that arrives after signing out is not kept', async (_name, ask) => {
  replies['GET /api/offline-copy'] = [{ status: 200, body: everything('firm') }]
  replies['GET /api/unlearned-words'] = [{ status: 200, body: { words: [] } }]
  replies['GET /api/history'] = [{ status: 200, body: { days: [] } }]
  const { asked, release } = holdAnswers()
  ask()
  await waitFor(() => expect(asked).toHaveBeenCalled())
  await forgetCopies()
  release()
  await settled()
  expect([...stored.keys()]).toEqual([])
})

test('a backup that arrives after signing out is not kept', async () => {
  replies['GET /api/backup?automatic=true'] = [{ status: 200, body: { createdAt: '2026-03-10T01:00:00Z', cards: [] } }]
  const { asked, release } = holdAnswers()
  const renewing = renewDeviceBackup()
  await waitFor(() => expect(asked).toHaveBeenCalled())
  await forgetDeviceBackup()
  release()
  expect(await renewing).toBe(false)
  expect([...stored.keys()]).toEqual([])
})

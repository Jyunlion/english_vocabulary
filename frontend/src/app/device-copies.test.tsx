import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { renderHook, waitFor } from '@testing-library/react'
import type { ReactNode } from 'react'
import { beforeEach, expect, test, vi } from 'vitest'
import { useSection } from '@/features/book/api'
import { saveCopy } from '@/lib/copies'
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

async function statusShownOffline() {
  replies['GET /api/sections/1'] = unreachable
  const wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={new QueryClient()}>{children}</QueryClientProvider>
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

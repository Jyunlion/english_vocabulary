import { renderHook } from '@testing-library/react'
import { beforeEach, expect, test, vi } from 'vitest'
import { savedFirst, saveLater, sendWaiting, useOutbox, waitingText } from './outbox'

let statuses: number[]
let sent: string[]
let contentType: string

beforeEach(async () => {
  localStorage.clear()
  sent = []
  statuses = []
  contentType = 'application/problem+json; charset=utf-8'
  vi.stubGlobal('fetch', async (url: string, init: RequestInit) => {
    sent.push(`${init.method} ${url}`)
    const status = statuses.shift() ?? 204
    return new Response(status === 204 ? null : '{}', { status, headers: { 'Content-Type': contentType } })
  })
})

test('records are sent one at a time in the order they were made', async () => {
  statuses = [503]
  saveLater('/words/1/card', 'PUT')
  saveLater('/words/1/reviews/a', 'PUT', { rating: 'recalled' })
  saveLater('/words/1/reviews/a', 'DELETE')
  await expect(savedFirst(async () => 'loaded')).rejects.toThrow('還有 3 筆學習紀錄先存在這台裝置，連上後會自動儲存。')
  await expect(savedFirst(async () => 'loaded')).resolves.toBe('loaded')
  expect(sent).toEqual(['PUT /api/words/1/card', 'PUT /api/words/1/card', 'PUT /api/words/1/reviews/a', 'DELETE /api/words/1/reviews/a'])
})

test('a record sent on a later day tells which day it was made', async () => {
  vi.useFakeTimers({ now: new Date(2026, 2, 5, 22), toFake: ['Date'] })
  const days: (string | null)[] = []
  let isOffline = true
  vi.stubGlobal('fetch', async (_: string, init: RequestInit) => {
    if (isOffline) throw new TypeError('offline')
    days.push(new Headers(init.headers).get('Study-Day'))
    return new Response(null, { status: 204 })
  })
  saveLater('/words/1/card', 'PUT')
  await sendWaiting()
  vi.setSystemTime(new Date(2026, 2, 6, 8))
  isOffline = false
  saveLater('/words/2/card', 'PUT')
  await sendWaiting()
  expect(days).toEqual(['2026-03-05', null])
  vi.useRealTimers()
})

test('a record the server refuses is dropped, but signing out keeps it', async () => {
  statuses = [409, 401]
  saveLater('/words/1/reviews/a', 'PUT')
  saveLater('/words/2/reviews/b', 'PUT')
  await sendWaiting()
  expect(localStorage.getItem('unsaved-study')).toContain('/words/2/reviews/b')
  expect(localStorage.getItem('unsaved-study')).not.toContain('/words/1/reviews/a')
  await sendWaiting()
  expect(localStorage.getItem('unsaved-study')).toBe('[]')
})

test('a refusal that did not come from this site keeps the record', async () => {
  statuses = [404, 403]
  contentType = 'text/html; charset=UTF-8'
  saveLater('/words/1/reviews/a', 'PUT')
  await sendWaiting()
  await sendWaiting()
  expect(localStorage.getItem('unsaved-study')).toContain('/words/1/reviews/a')
  await sendWaiting()
  expect(localStorage.getItem('unsaved-study')).toBe('[]')
})

test('records sent from another tab do not leave this one waiting', async () => {
  const { result } = renderHook(useOutbox)
  statuses = [503]
  saveLater('/words/1/card', 'PUT')
  await sendWaiting()
  await vi.waitFor(() => expect(result.current).toMatchObject({ waiting: 1, stuck: true }))
  localStorage.setItem('unsaved-study', '[]')
  await sendWaiting()
  await vi.waitFor(() => expect(result.current).toMatchObject({ waiting: 0, stuck: false }))
  saveLater('/words/2/card', 'PUT')
  await vi.waitFor(() => expect(sent).toEqual(['PUT /api/words/1/card', 'PUT /api/words/2/card']))
})

test('a full device says the records are lost if the site is closed, until they are sent', async () => {
  const { result } = renderHook(useOutbox)
  statuses = [503]
  const setItem = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw new DOMException('full', 'QuotaExceededError')
  })
  saveLater('/words/1/card', 'PUT')
  await sendWaiting()
  await vi.waitFor(() => expect(result.current).toEqual({ waiting: 1, stuck: true, isStorageFull: true }))
  expect(waitingText(result.current)).toBe('現在連不上網站，這台裝置的空間又滿了，1 筆紀錄存不下來。連上以前，請先不要關掉這個網站。')
  setItem.mockRestore()
  await sendWaiting()
  await vi.waitFor(() => expect(result.current).toEqual({ waiting: 0, stuck: false, isStorageFull: false }))
})

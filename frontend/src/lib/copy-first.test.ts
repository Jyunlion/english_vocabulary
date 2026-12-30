import { QueryClient } from '@tanstack/react-query'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { saveCopy } from './copies'
import { copyFirst, isCopyBeingRenewed } from './copy-first'

const show = copyFirst(['list'], '/list', ({ words }: { words: string[] }) => words)
const showToday = copyFirst(['list'], '/list', ({ words }: { words: string[] }) => words, { onlyToday: true })

beforeEach(() => {
  const stored = new Map<string, Response>()
  vi.stubGlobal('caches', { open: async () => ({ put: async (key: string, response: Response) => void stored.set(key, response) }), match: async (key: string) => stored.get(key)?.clone() })
})

afterEach(() => vi.unstubAllGlobals())

test('a list kept on the device is shown and still counts as out of date', async () => {
  const client = new QueryClient()
  await saveCopy('/list', { words: ['pen'] })
  await show(client, () => true)
  expect(client.getQueryData(['list'])).toEqual(['pen'])
  expect(client.getQueryState(['list'])?.dataUpdatedAt).toBe(0)
})

test('a kept list never replaces one that was already read', async () => {
  const client = new QueryClient()
  client.setQueryData(['list'], ['desk'])
  await saveCopy('/list', { words: ['pen'] })
  await show(client, () => true)
  expect(client.getQueryData(['list'])).toEqual(['desk'])
})

test('a list that names days is not taken from another day', async () => {
  const client = new QueryClient()
  await saveCopy('/list', { words: ['pen'] }, '2020-01-01')
  await showToday(client, () => true)
  expect(client.getQueryData(['list'])).toBeUndefined()
})

test('nothing is shown after the page was left', async () => {
  const client = new QueryClient()
  await saveCopy('/list', { words: ['pen'] })
  await show(client, () => false)
  expect(client.getQueryData(['list'])).toBeUndefined()
})

test('a kept list is being renewed only while the server is asked', () => {
  expect(isCopyBeingRenewed({ dataUpdatedAt: 0, isFetching: true })).toBe(true)
  expect(isCopyBeingRenewed({ dataUpdatedAt: 0, isFetching: false })).toBe(false)
  expect(isCopyBeingRenewed({ dataUpdatedAt: 5, isFetching: true })).toBe(false)
})

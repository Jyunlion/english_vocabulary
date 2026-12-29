import { act, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, onTestFinished, test, vi } from 'vitest'
import { forgetCopies, savedCopy, withCopy } from '@/lib/copies'
import { open, pastDoubleTap, replies, requests, reviewed, section, summary, word } from './app-test-kit'

const studied = { ...word, audio: { start: 0, end: 1 }, status: 'learning', known: false, dueInDays: 3 }
const other = { ...studied, id: 8, headword: 'reusable' }
const learnedOf = (words: object[]) => ({ today: '2026-03-10', days: [{ date: '2026-03-09', words }], lookalikes: [], oftenForgotten: words, forgottenLately: [], sectionsLately: [], recall: { reviewed: 0, remembered: 0 }, recallBefore: { reviewed: 0, remembered: 0 }, firmCount: 0, upcoming: [] })

function holdNext(path: string) {
  const send = window.fetch
  let release: () => void = () => undefined
  const held = new Promise<void>((resolve) => (release = resolve))
  vi.stubGlobal('fetch', async (url: string, init?: RequestInit) => {
    if (url === `/api${path}`) await held
    return send(url, init)
  })
  return () => release()
}

function goOffline() {
  vi.stubGlobal('fetch', () => Promise.reject(new TypeError('offline')))
}

function timesAsked(path: string) {
  return requests.filter(({ key }) => key === `GET /api${path}`).length
}

function offerSection(words: object[]) {
  replies['GET /api/sections'] = [{ status: 200, body: { sections: [{ ...section, wordCount: 2, learnedCount: 2, firmCount: 0 }] } }]
  replies['GET /api/sections/1'] = [{ status: 200, body: { ...section, words } }]
}

test('a practice waits for the words as they are now, not the ones read earlier', async () => {
  replies['GET /api/learned'] = [{ status: 200, body: learnedOf([studied]) }]
  open('/learned')
  const start = await screen.findByRole('link', { name: /^常忘記的/ })
  const release = holdNext('/learned')
  replies['GET /api/learned'] = [{ status: 200, body: learnedOf([studied, other]) }]
  await userEvent.click(start)
  expect(screen.getByText('載入中')).toBeInTheDocument()
  release()
  expect(await screen.findByText('2 個')).toBeInTheDocument()
})

test('a practice starts with the words read earlier when there is no connection', async () => {
  replies['GET /api/learned'] = [{ status: 200, body: learnedOf([studied]) }]
  open('/learned')
  const start = await screen.findByRole('link', { name: /^常忘記的/ })
  goOffline()
  await userEvent.click(start)
  expect(await screen.findByRole('button', { name: /^看英文，想意思/ })).toBeInTheDocument()
})

test('a playlist waits for the words as they are now and keeps them while it is open', async () => {
  offerSection([studied])
  open('/book/1')
  const listen = await screen.findByRole('link', { name: '連續播放' })
  const release = holdNext('/sections/1')
  replies['GET /api/sections/1'] = [
    { status: 200, body: { ...section, words: [studied, other] } },
    { status: 200, body: { ...section, words: [other] } },
  ]
  await userEvent.click(listen)
  expect(screen.queryByText('第 1 個，共 1 個')).toBeNull()
  release()
  expect(await screen.findByText('第 1 個，共 2 個')).toBeInTheDocument()
  const asked = timesAsked('/sections/1')
  act(() => void window.dispatchEvent(new Event('visibilitychange')))
  await waitFor(() => expect(timesAsked('/sections/1')).toBeGreaterThan(asked))
  await act(async () => undefined)
  expect(screen.getByRole('heading', { name: 'refillable' })).toBeInTheDocument()
  expect(screen.getByText('第 1 個，共 2 個')).toBeInTheDocument()
})

test('a finished round asks again for the words of an opened reading', async () => {
  replies['GET /api/readings/9'] = [{ status: 200, body: { id: 9, title: 'A Pen', translation: '一枝筆', page: 1, extra: true, own: false, finished: false, paragraphs: [{ text: 'A refillable pen.', translation: '可再裝的筆。', focus: ['refillable'] }] } }]
  replies['PUT /api/words/7/reviews'] = [reviewed]
  open('/readings/9')
  await screen.findByRole('heading', { name: 'A Pen' })
  await pastDoubleTap()
  await userEvent.click(screen.getByRole('link', { name: '今天' }))
  await userEvent.click(await screen.findByRole('link', { name: /開始/ }))
  await screen.findByRole('heading', { name: 'refillable' })
  replies['GET /api/summary'] = [{ status: 200, body: { ...summary, reviewsDue: 0, reviewsInRound: 0, reviewedToday: 1 } }]
  await userEvent.keyboard(' 2')
  await screen.findByRole('heading', { name: '今天的份做完了' })
  const wordsAsked = timesAsked('/readings/9/words')
  act(() => {
    window.history.pushState(null, '', '/readings/9')
    window.dispatchEvent(new PopStateEvent('popstate'))
  })
  await screen.findByRole('heading', { name: 'A Pen' })
  await waitFor(() => expect(timesAsked('/readings/9/words')).toBeGreaterThan(wordsAsked))
})

test('an answer that arrives after signing out is not kept on the device', async () => {
  const stored = new Map<string, Response>()
  vi.stubGlobal('caches', { open: async () => ({ put: async (key: string, response: Response) => void stored.set(key, response) }), match: async (key: string) => stored.get(key)?.clone(), delete: async () => stored.clear() })
  onTestFinished(() => void vi.unstubAllGlobals())
  let answer: (value: string[]) => void = () => undefined
  const asked = withCopy('/list', { load: () => new Promise<string[]>((resolve) => (answer = resolve)) })
  await forgetCopies()
  answer(['pen'])
  expect(await asked).toEqual(['pen'])
  await new Promise((resolve) => setTimeout(resolve))
  expect(await savedCopy('/list')).toBeUndefined()
  await withCopy('/list', { load: async () => ['desk'] })
  await waitFor(async () => expect(await savedCopy('/list')).toEqual(['desk']))
})

import { cleanup, screen, waitForElementToBeRemoved } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test, vi } from 'vitest'
import { keepSession } from '@/features/study/kept-session'
import { startSession, type Queue } from '@/features/study/session'
import { signedOutEvent } from '@/lib/api'
import { keep, studyDay } from '@/lib/kept-today'
import { section, word, summary, reviewed, replies, requests, open, quizStory } from './app-test-kit'

test('a rating that fails to save does not stop the round and is retried with the same id', async () => {
  replies['PUT /api/words/7/reviews'] = [{ status: 500, body: { detail: '伺服器出了問題。' } }, reviewed]
  open('/study')
  await screen.findByRole('heading', { name: 'refillable' })
  await userEvent.keyboard(' 2')
  expect(await screen.findByText('今天想起 1 個單字。')).toBeInTheDocument()
  expect(await screen.findByText(/1 筆紀錄先存在這台裝置/)).toBeInTheDocument()
  window.dispatchEvent(new Event('online'))
  await waitForElementToBeRemoved(() => screen.queryByText(/先存在這台裝置/))
  const saves = requests.filter(({ key }) => key.startsWith('PUT'))
  expect(saves).toHaveLength(2)
  expect(saves[0].key).toBe(saves[1].key)
  expect(saves[1].body).toEqual({ rating: 'recalled' })
})

test('ratings left unsaved when the app closes are saved before the next queue is loaded', async () => {
  replies['PUT /api/words/7/reviews'] = [{ status: 503, body: {} }, reviewed]
  open('/study')
  await screen.findByRole('heading', { name: 'refillable' })
  await userEvent.keyboard(' 1')
  expect(await screen.findByText(/1 筆紀錄先存在這台裝置/)).toBeInTheDocument()
  cleanup()
  requests.length = 0
  open('/study')
  await screen.findByRole('button', { name: '看答案' })
  const order = requests.map(({ key }) => key.replace(/(reviews|known)\/.+/, '$1'))
  expect(order.indexOf('PUT /api/words/7/reviews')).toBeGreaterThan(-1)
  expect(order.indexOf('PUT /api/words/7/reviews')).toBeLessThan(order.indexOf('GET /api/queue'))
})

test('a round kept in an unknown shape is replaced by the one from the server', async () => {
  localStorage.setItem('study-round', JSON.stringify({ day: studyDay(), value: {} }))
  open('/study')
  expect(await screen.findByRole('heading', { name: 'refillable' })).toBeInTheDocument()
})

test('a round loaded before losing the network can be left and continued', async () => {
  open('/')
  await screen.findByRole('link', { name: '開始' })
  await vi.waitFor(() => expect(localStorage.getItem('study-round')).toContain('refillable'))
  vi.stubGlobal('fetch', () => Promise.reject(new TypeError('offline')))
  await userEvent.click(screen.getByRole('link', { name: '開始' }))
  expect(await screen.findByRole('heading', { name: 'refillable' })).toBeInTheDocument()
})

test('the round loaded earlier today shows while the server is still waking up', async () => {
  const first = open('/')
  await screen.findByRole('link', { name: '開始' })
  await vi.waitFor(() => expect(localStorage.getItem('study-round')).toContain('refillable'))
  first.unmount()
  vi.stubGlobal('fetch', () => new Promise(() => undefined))
  open('/')
  expect(screen.getByRole('heading', { name: '複習 1 個' })).toBeInTheDocument()
  await userEvent.click(screen.getByRole('link', { name: '開始' }))
  expect(await screen.findByRole('heading', { name: 'refillable' }, { timeout: 2500 })).toBeInTheDocument()
})

test('a finished day still opens without a connection', async () => {
  replies['GET /api/summary'] = [{ status: 200, body: { ...summary, date: studyDay(), reviewsDue: 0, reviewsInRound: 0, introducedToday: 10 } }]
  const first = open('/')
  await screen.findByRole('heading', { name: '今天的份做完了' })
  first.unmount()
  vi.stubGlobal('fetch', () => Promise.reject(new TypeError('offline')))
  open('/')
  expect(screen.getByRole('heading', { name: '今天的份做完了' })).toBeInTheDocument()
  expect(await screen.findByText('現在連不上網站，先顯示上次連線時的內容。')).toBeInTheDocument()
})

test('the site opens without a network when a round was kept today', async () => {
  open('/')
  await screen.findByRole('link', { name: '開始' })
  await vi.waitFor(() => expect(localStorage.getItem('study-round')).toContain('refillable'))
  cleanup()
  vi.stubGlobal('fetch', () => Promise.reject(new TypeError('offline')))
  open('/study')
  expect(await screen.findByRole('heading', { name: 'refillable' })).toBeInTheDocument()
})

test('a note written offline shows again after reopening', async () => {
  const waiting = [{ id: 'a', path: '/words/31/note', method: 'PUT', body: { text: '想到加油站' } }]
  localStorage.setItem('unsaved-study', JSON.stringify(waiting))
  replies['PUT /api/words/31/note'] = [{ status: 503 }]
  replies['GET /api/queue'][0].body = { items: [{ mode: 'review', word: { ...word, id: 31 }, section, next: { recalled: 3, easy: 9 } }], learnedToday: 0, recalledToday: 0, spare: [], knownToday: 0 }
  keepSession(startSession(replies['GET /api/queue'][0].body as Queue))
  open('/study')
  await screen.findByRole('heading', { name: 'refillable' })
  await userEvent.keyboard(' ')
  expect(await screen.findByText('想到加油站')).toBeInTheDocument()
})

test('an article sent without a connection says that it is kept here', async () => {
  open('/articles/new')
  await userEvent.type(await screen.findByLabelText('內文'), 'A short text.')
  vi.stubGlobal('fetch', () => Promise.reject(new TypeError('offline')))
  await userEvent.click(screen.getByRole('button', { name: '存起來讀' }))
  expect(await screen.findByRole('alert')).toHaveTextContent('內容幫你留在這台裝置')
  expect(screen.getByRole('button', { name: '存起來讀' })).toBeEnabled()
})

test('a finished day does not ask for more when opened offline', async () => {
  replies['GET /api/summary'] = [{ status: 200, body: { ...summary, date: studyDay(), reviewsDue: 18, reviewsInRound: 18, roundFinished: true, reviewedToday: 40 } }]
  open('/')
  await screen.findByRole('heading', { name: '今天的份做完了' })
  await vi.waitFor(() => expect(localStorage.getItem('study-round')).toContain('refillable'))
  cleanup()
  keep('practices', { 'mixed-uses': { clue: 'mixed-use', total: 2, pending: [7], missed: [], steps: [] } })
  vi.stubGlobal('fetch', () => Promise.reject(new TypeError('offline')))
  open('/')
  expect(await screen.findByText(/現在連不上網站/)).toBeInTheDocument()
  expect(screen.getByRole('heading', { name: '今天的份做完了' })).toBeInTheDocument()
  expect(screen.getByRole('link', { name: /混著考.*接著練習，還剩 1 個/ })).toHaveAttribute('href', '/practice/mixed-uses')
  expect(screen.queryByRole('heading', { name: /離線也可以學/ })).not.toBeInTheDocument()
})

test('a page left open since yesterday offers the new day when there is no connection', async () => {
  replies['GET /api/summary'] = [{ status: 200, body: { ...summary, date: '2026-03-04', reviewsDue: 18, reviewsInRound: 18, roundFinished: true, reviewedToday: 40 } }]
  open('/')
  await screen.findByRole('heading', { name: '今天的份做完了' })
  await vi.waitFor(() => expect(localStorage.getItem('study-round')).toContain('refillable'))
  localStorage.removeItem('summary')
  vi.stubGlobal('fetch', () => Promise.reject(new TypeError('offline')))
  window.dispatchEvent(new Event('visibilitychange'))
  expect(await screen.findByText('離線也可以學')).toBeInTheDocument()
  expect(screen.queryByRole('heading', { name: '今天的份做完了' })).not.toBeInTheDocument()
  expect(screen.queryByRole('link', { name: '再做一輪' })).not.toBeInTheDocument()
})

test('an answer about yesterday that arrives after the day has changed does not count as today', async () => {
  replies['GET /api/summary'] = [{ status: 200, body: { ...summary, date: '2026-03-04', reviewsDue: 18, reviewsInRound: 18, roundFinished: true, reviewedToday: 40 } }]
  replies['GET /api/queue'] = [{ status: 200, body: { date: '2026-03-04', items: [], learnedToday: 0, recalledToday: 40, spare: [], knownToday: 0 } }]
  open('/')
  await screen.findByRole('heading', { name: '今天的份做完了' })
  await vi.waitFor(() => expect(localStorage.getItem('study-round')).toContain('2026-03-04'))
  cleanup()
  keep('tomorrow-round', startSession({ date: studyDay(), items: [{ mode: 'review', word, section, next: { recalled: 3, easy: 9 } }], learnedToday: 0, recalledToday: 0, spare: [], knownToday: 0 }))
  vi.stubGlobal('fetch', () => Promise.reject(new TypeError('offline')))
  open('/')
  expect(await screen.findByText('離線也可以學')).toBeInTheDocument()
})

test('texts, their practice and the search work offline without being opened before', async () => {
  const stored = new Map<string, Response>()
  const cache = { put: async (key: string, response: Response) => void stored.set(key, response) }
  vi.stubGlobal('caches', { open: async () => cache, match: async (key: string) => stored.get(key)?.clone(), delete: async () => stored.clear() })
  const known = { ...word, status: 'learning', known: false, dueInDays: 3, affix: 're-', via: null }
  const reading = { id: 4, title: 'A Long Walk', translation: '走很遠', page: 1, extra: true, own: false, finished: false, paragraphs: [{ text: 'My pen is refillable.', translation: '我的筆可以換芯。', focus: ['refillable'] }], questions: quizStory.questions.slice(0, 1) }
  replies['GET /api/sections'] = [{ status: 200, body: { sections: [{ ...section, wordCount: 1, learnedCount: 1, firmCount: 0 }] } }]
  replies['GET /api/learned'] = [{ status: 200, body: { today: '2026-03-10', days: [], oftenForgotten: [], lookalikes: [] } }]
  replies['GET /api/history'] = [{ status: 200, body: { today: '2026-03-10', days: [] } }]
  replies['GET /api/offline-copy'] = [{ status: 200, body: { words: [known], readings: [{ ...reading, wordIds: [7] }] } }]
  replies['GET /api/backup?automatic=true'] = [{ status: 200, body: { createdAt: '2026-03-10T01:00:00Z', cards: [] } }]
  replies['GET /api/readings'] = [{ status: 200, body: { readings: [reading] } }]
  replies['GET /api/summary'] = [{ status: 200, body: { ...summary, date: studyDay() } }]
  localStorage.setItem('reading-started', '4')
  open('/')
  await screen.findByRole('link', { name: '開始' })
  await vi.waitFor(() => expect([...stored.keys()]).toContain('/copies/offline-copy'))
  expect(requests.filter(({ key }) => key === 'GET /api/sections')).toHaveLength(1)
  cleanup()
  vi.stubGlobal('fetch', () => new Promise(() => undefined))
  open('/')
  expect(await screen.findByRole('link', { name: /A Long Walk/ })).toBeInTheDocument()
  cleanup()
  vi.stubGlobal('fetch', () => Promise.reject(new TypeError('offline')))
  open('/')
  await screen.findAllByText(/現在連不上網站/)
  expect(await screen.findByRole('link', { name: /A Long Walk/ })).toHaveAttribute('href', '/readings/4')
  cleanup()
  open('/readings/4')
  await userEvent.click(await screen.findByRole('button', { name: 'refillable' }))
  expect(await screen.findAllByText('可重新裝填的')).not.toHaveLength(0)
  cleanup()
  open('/readings/4/practice')
  expect(await screen.findByRole('button', { name: /^看英文，想意思/ })).toBeInTheDocument()
  cleanup()
  open('/readings/4/questions')
  expect(await screen.findByRole('heading', { name: 'What color is the pen?' })).toBeInTheDocument()
  cleanup()
  open('/readings/4/cloze')
  expect(await screen.findByText(/還湊不出 5 格/)).toBeInTheDocument()
  cleanup()
  open('/exam')
  expect(await screen.findByText('學過 20 個單字後就可以考，現在學過 1 個。')).toBeInTheDocument()
  cleanup()
  open('/learned')
  expect(await screen.findByText('還沒有學過的單字')).toBeInTheDocument()
  cleanup()
  open('/book/1')
  expect(await screen.findByRole('heading', { name: 're-' })).toBeInTheDocument()
  cleanup()
  open('/book?q=refil')
  expect(await screen.findByText('找到 1 個單字。')).toBeInTheDocument()
})

test('opening offline after signing out asks to sign in', async () => {
  open('/')
  await screen.findByRole('link', { name: '全書' })
  window.dispatchEvent(new Event(signedOutEvent))
  await screen.findByLabelText('密碼')
  cleanup()
  vi.stubGlobal('fetch', () => Promise.reject(new TypeError('offline')))
  open('/')
  expect(screen.getByLabelText('密碼')).toBeInTheDocument()
})

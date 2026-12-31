import { act, cleanup, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test, vi } from 'vitest'
import { keepExam, keptExam, missedWordIds, startExam } from '@/features/learned/exam'
import { saveCopy } from '@/lib/copies'
import { word, summary, replies, requests, changesSent, open, pastDoubleTap } from './app-test-kit'

const examLetters = [...'燈河椅匙窗雲鞋鼓鐘傘橋井帆繩箱罐鏡梯鍋碗杯盤']

const examWords = examLetters.map((meaning, index) => {
  const headword = `item${String.fromCharCode(97 + index)}`
  const newSentence = index % 2 ? { text: `Her ${headword} is old.`, translation: '她的很舊。', focus: [headword] } : null
  return { ...word, id: 100 + index, headword, senses: [{ partOfSpeech: '名', meaning }], newSentence, status: 'learning', known: false, dueInDays: 3, affix: 're-', via: null }
})

function pickAnswer(isRight: boolean) {
  const { questions, position } = keptExam()!
  const { headword, meaning, sentence } = questions[position]
  if (!sentence) expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(headword)
  const right = screen.getByRole('radio', { name: sentence ? headword : meaning })
  return isRight ? right : screen.getAllByRole('radio').find((radio) => radio !== right)!
}

function press(name: string | RegExp) {
  screen.getByRole('button', { name }).focus()
  return userEvent.keyboard('{Enter}')
}

test('an exam gives no feedback until it is handed in, can be left and lists what was missed', async () => {
  replies['GET /api/offline-copy'] = [{ status: 200, body: { words: examWords, readings: [] } }]
  replies['PUT /api/exam-results'] = [{ status: 204 }]
  replies['POST /api/reviews'] = [{ status: 204 }]
  replies['GET /api/exam-results'] = [{ status: 200, body: { results: [{ id: 'before', date: '2026-03-01', correct: 12, total: 20 }] } }]
  open('/exam')
  expect(await screen.findByText(/20 題答對 12 題$/)).toBeInTheDocument()
  await screen.findByRole('button', { name: '開始' })
  await press('開始')
  expect(screen.getByText('還剩 20 題')).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: '上一題' })).not.toBeInTheDocument()
  act(() => pickAnswer(true).click())
  act(() => pickAnswer(false).click())
  expect(screen.getAllByRole('radio', { checked: true })).toEqual([pickAnswer(false)])
  expect(document.body).not.toHaveTextContent(/答對|答錯/)
  await press('下一題')
  await press('先跳過')
  const third = document.querySelector('main')!.textContent
  cleanup()
  open('/exam')
  await screen.findByText('還剩 19 題')
  expect(document.querySelector('main')!.textContent).toBe(third)
  for (let index = 2; index < 20; index += 1) {
    act(() => pickAnswer(true).click())
    await press(index === 19 ? '交卷前檢查' : '下一題')
  }
  expect(screen.getByRole('heading', { name: '還有 1 題沒答' })).toBeInTheDocument()
  expect(screen.getByRole('button', { name: '2，還沒答' })).toBeInTheDocument()
  expect(screen.getByRole('button', { name: '答第 2 題' })).toBeInTheDocument()
  await press('1，答了，可以改')
  expect(screen.getByText('第 1 題')).toBeInTheDocument()
  await press('下一題')
  expect(screen.getByText('第 2 題')).toBeInTheDocument()
  await press('回去交卷')
  await press('交卷')
  expect(screen.getByRole('heading', { name: '20 題答對 18 題' })).toBeInTheDocument()
  expect(screen.getByText('沒有作答')).toBeInTheDocument()
  expect(screen.getAllByLabelText('你選的')[0]).toBeInTheDocument()
  expect(screen.getByRole('heading', { name: '答對的 18 個' })).toBeInTheDocument()
  await waitFor(() => expect(changesSent()).toHaveLength(1))
  expect(changesSent()[0]).toMatch(/^PUT \/api\/exam-results\/[0-9a-f-]{36}$/)
  expect(requests.find(({ key }) => key.startsWith('PUT'))?.body).toEqual({ correct: 18, total: 20 })
  await userEvent.click(screen.getByRole('button', { name: '明天複習這 2 個' }))
  expect(await screen.findByText('明天會先複習這幾個')).toBeInTheDocument()
  expect(requests.find(({ key }) => key.startsWith('POST'))?.body).toEqual({ wordIds: missedWordIds(keptExam()) })
  await pastDoubleTap()
  await userEvent.click(screen.getByRole('link', { name: '練這 2 個' }))
  await userEvent.click(await screen.findByRole('button', { name: /^看英文，想意思/ }))
  expect(screen.getByText('還剩 2 個')).toBeInTheDocument()
})

test('the exam tile starts a new exam after one is handed in, and still leads to its result', async () => {
  const questions = examWords.slice(0, 20).map(({ id, headword }) => ({ wordId: id, headword, meaning: '意思', sentence: null, options: [{ term: headword, meaning: '意思' }] }))
  keepExam({ ...startExam(questions, 1318), submitted: true })
  replies['GET /api/offline-copy'] = [{ status: 200, body: { words: examWords, readings: [] } }]
  replies['GET /api/learned'] = [{ status: 200, body: { today: '2026-03-10', days: [{ date: '2026-03-09', words: [examWords[0]] }], lookalikes: [], oftenForgotten: [], forgottenLately: [], recall: { reviewed: 0, remembered: 0 }, recallBefore: { reviewed: 0, remembered: 0 }, firmCount: 0, upcoming: [] } }]
  replies['GET /api/summary'] = [{ status: 200, body: { ...summary, learnedCount: 24 } }]
  open('/learned')
  await userEvent.click(await screen.findByRole('link', { name: /^小考/ }))
  expect(await screen.findByRole('button', { name: '開始' })).toBeInTheDocument()
  await press('看今天考的成績')
  expect(screen.getByRole('heading', { name: '20 題答對 0 題' })).toBeInTheDocument()
})

test('a double tap does not answer the next exam question', async () => {
  replies['GET /api/offline-copy'] = [{ status: 200, body: { words: examWords, readings: [] } }]
  open('/exam')
  await userEvent.click(await screen.findByRole('button', { name: '開始' }))
  await userEvent.click(screen.getAllByText(/./, { selector: 'label span' })[0])
  await userEvent.click(screen.getByRole('button', { name: '先跳過' }))
  expect(screen.getByText('還剩 20 題')).toBeInTheDocument()
  expect(screen.queryByRole('radio', { checked: true })).not.toBeInTheDocument()
})

test('an exam that cannot be sent still shows its result and is kept for later', async () => {
  replies['GET /api/offline-copy'] = [{ status: 200, body: { words: examWords, readings: [] } }]
  replies['PUT /api/exam-results'] = [{ status: 503, body: { detail: '暫時無法使用。' } }]
  open('/exam')
  await screen.findByRole('button', { name: '開始' })
  await press('開始')
  for (let index = 0; index < 20; index += 1) await press('先跳過')
  await press('交卷')
  expect(screen.getByRole('heading', { name: '20 題答對 0 題' })).toBeInTheDocument()
  expect(screen.queryByText(/上次/)).not.toBeInTheDocument()
  expect(localStorage.getItem('unsaved-study')).toContain('/exam-results/')
})

test('two exams on one day are told apart by their time', async () => {
  localStorage.setItem('time-zone', 'Asia/Taipei')
  replies['GET /api/offline-copy'] = [{ status: 200, body: { words: examWords, readings: [] } }]
  const results = [{ id: 'b', date: '2026-03-01', submittedAt: '2026-03-01T06:30:00Z', correct: 18, total: 20 }, { id: 'a', date: '2026-03-01', submittedAt: '2026-03-01T01:05:00Z', correct: 12, total: 20 }, { id: 'c', date: '2026-02-20', submittedAt: '2026-02-20T01:05:00Z', correct: 9, total: 20 }]
  replies['GET /api/exam-results'] = [{ status: 200, body: { results } }]
  open('/exam')
  const listed = (await screen.findAllByText(/20 題答對/)).map(({ textContent }) => textContent)
  expect(listed[0]).toMatch(/^2026 年 3 月 1 日（日） 14:30，20 題答對 18 題$/)
  expect(listed[1]).toMatch(/^2026 年 3 月 1 日（日） 09:05，20 題答對 12 題$/)
  expect(listed[2]).toBe('2026 年 2 月 20 日（五），20 題答對 9 題')
})

test('the start of an exam waits for the earlier scores, so nothing moves when they arrive', async () => {
  replies['GET /api/offline-copy'] = [{ status: 200, body: { words: examWords, readings: [] } }]
  replies['GET /api/exam-results'] = [{ status: 200, body: { results: [{ id: 'before', date: '2026-03-01', correct: 12, total: 20 }] } }]
  const answer = window.fetch
  vi.stubGlobal('fetch', async (...request: Parameters<typeof fetch>) => {
    if (String(request[0]).endsWith('/exam-results')) await new Promise((resolve) => setTimeout(resolve, 200))
    return answer(...request)
  })
  open('/exam')
  await screen.findByRole('button', { name: '開始' })
  expect(screen.getByRole('heading', { name: '之前的成績' })).toBeInTheDocument()
})

test('an exam is not offered before twenty words are learned', async () => {
  replies['GET /api/offline-copy'] = [{ status: 200, body: { words: examWords.map((item, index) => ({ ...item, status: index < 19 ? 'learning' : 'new' })), readings: [] } }]
  open('/exam')
  expect(await screen.findByText('學過 20 個單字後就可以考，現在學過 19 個。')).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: '開始' })).not.toBeInTheDocument()
})

test('the learned words tell how many more are needed for an exam', async () => {
  replies['GET /api/summary'] = [{ status: 200, body: { ...summary, learnedCount: 12 } }]
  replies['GET /api/learned'] = [{ status: 200, body: { today: '2026-03-10', days: [{ date: '2026-03-09', words: [examWords[0]] }], oftenForgotten: [], lookalikes: [], recall: { reviewed: 0, remembered: 0 }, recallBefore: { reviewed: 0, remembered: 0 }, firmCount: 0, upcoming: [] } }]
  open('/learned')
  expect(await screen.findByText('學滿 20 個，開放')).toBeInTheDocument()
  expect(screen.getByText('12 / 20')).toBeInTheDocument()
  expect(screen.queryByRole('link', { name: /^小考，20 題/ })).not.toBeInTheDocument()
})

test('a finished day offers an exam only when the last one is a week ago', async () => {
  replies['GET /api/summary'] = [{ status: 200, body: { ...summary, reviewsInRound: 0, reviewsDue: 0, reviewedToday: 3, learnedCount: 20 } }]
  replies['GET /api/exam-results'] = [{ status: 200, body: { results: [{ id: 'before', date: '2026-03-03', correct: 12, total: 20 }] } }]
  open('/')
  expect(await screen.findByRole('link', { name: /^小考 20 題/ })).toHaveAttribute('href', '/exam')
  cleanup()
  replies['GET /api/exam-results'] = [{ status: 200, body: { results: [{ id: 'before', date: '2026-03-04', correct: 12, total: 20 }] } }]
  requests.length = 0
  open('/')
  await screen.findByRole('heading', { name: '今天的份做完了' })
  await waitFor(() => expect(requests.map(({ key }) => key)).toContain('GET /api/exam-results'))
  await act(async () => {})
  expect(screen.queryByRole('link', { name: /^小考 20 題/ })).not.toBeInTheDocument()
})

test('an exam can be answered and moved on from the keyboard, but not skipped by accident', async () => {
  replies['GET /api/offline-copy'] = [{ status: 200, body: { words: examWords, readings: [] } }]
  open('/exam')
  await screen.findByRole('button', { name: '開始' })
  await userEvent.keyboard(' ')
  expect(screen.getByRole('button', { name: '開始' })).toBeInTheDocument()
  await userEvent.keyboard('{Enter} ')
  expect(screen.getByText('還剩 20 題')).toBeInTheDocument()
  await userEvent.keyboard('2 ')
  expect(screen.getByText('還剩 19 題')).toBeInTheDocument()
  await userEvent.keyboard('3{Enter}')
  expect(screen.getByText('還剩 18 題')).toBeInTheDocument()
  for (let index = 2; index < 20; index += 1) await userEvent.keyboard('1{Enter}')
  expect(screen.getByRole('button', { name: '交卷' })).toBeInTheDocument()
  await userEvent.keyboard('{Enter}')
  expect(screen.queryByRole('heading', { name: /^20 題答對/ })).not.toBeInTheDocument()
  await new Promise((resolve) => setTimeout(resolve, 850))
  await userEvent.keyboard(' ')
  expect(screen.getByRole('button', { name: '交卷' })).toBeInTheDocument()
  await userEvent.keyboard('{Enter}')
  expect(screen.getByRole('heading', { name: /^20 題答對/ })).toBeInTheDocument()
})

test('an exam draws from the words another device has learned since the copy was saved', async () => {
  const stored = new Map<string, Response>()
  const cache = { put: async (key: string, response: Response) => void stored.set(key, response) }
  vi.stubGlobal('caches', { open: async () => cache, match: async (key: string) => stored.get(key)?.clone(), delete: async () => stored.clear() })
  await saveCopy('/offline-copy', { words: examWords.map((item, index) => ({ ...item, status: index < 20 ? 'learning' : 'new' })), readings: [] })
  replies['GET /api/summary'] = [{ status: 200, body: { ...summary, learnedCount: examWords.length } }]
  replies['GET /api/offline-copy'] = [{ status: 200, body: { words: examWords, readings: [] } }]
  open('/exam')
  expect(await screen.findByText(new RegExp(`從學過的 ${examWords.length} 個不同的單字裡`))).toBeInTheDocument()
  cleanup()
  replies['GET /api/summary'] = [{ status: 200, body: { ...summary, learnedCount: examWords.length + 1 } }]
  replies['GET /api/offline-copy'] = [{ status: 503, body: {} }]
  open('/exam')
  expect(await screen.findByText(/今天剛學的先不考/)).toBeInTheDocument()
})

test('the result marks the estimate, the firm words and all distinct words on one bar', async () => {
  const twin = { ...examWords[0], id: 900, status: 'firm' }
  const words = examWords.map((item, index) => ({ ...item, status: index < 6 ? 'firm' : 'learning' }))
  replies['GET /api/offline-copy'] = [{ status: 200, body: { words: [...words, twin], readings: [] } }]
  replies['PUT /api/exam-results'] = [{ status: 204 }]
  open('/exam')
  await screen.findByRole('button', { name: '開始' })
  await press('開始')
  expect(keptExam()).toMatchObject({ learnedCount: words.length, firmCount: 6 })
  cleanup()
  const { questions } = keptExam()!
  keepExam({ ...startExam(questions, 1000, 700), answers: questions.map(({ headword }, index) => (index < 10 ? headword : null)), submitted: true })
  open('/exam')
  expect(await screen.findByText('大約記得 390 到 610 個')).toBeInTheDocument()
  expect(screen.getByText('記牢了 700 個')).toBeInTheDocument()
  expect(screen.getByText('學過 1,000 個不同的單字')).toBeInTheDocument()
  expect(screen.queryByText(/沒把握時/)).not.toBeInTheDocument()
  cleanup()
  keepExam({ ...keptExam()!, firmCount: 0 })
  open('/exam')
  expect(await screen.findByText('大約記得 390 到 610 個')).toBeInTheDocument()
  expect(screen.queryByText(/^記牢了/)).not.toBeInTheDocument()
})

test('an exam after midnight still belongs to the day before and says so', async () => {
  vi.useFakeTimers({ now: new Date('2026-03-02T04:00:00Z'), toFake: ['Date'] })
  localStorage.setItem('time-zone', 'Asia/Taipei')
  const results = [{ id: 'b', date: '2026-03-01', submittedAt: '2026-03-01T16:24:00Z', correct: 18, total: 20 }, { id: 'a', date: '2026-03-01', submittedAt: '2026-03-01T04:03:00Z', correct: 12, total: 20 }]
  replies['GET /api/offline-copy'] = [{ status: 200, body: { words: examWords, readings: [] } }]
  replies['GET /api/exam-results'] = [{ status: 200, body: { results } }]
  open('/exam')
  expect(await screen.findByText('昨天半夜 00:24')).toBeInTheDocument()
  expect(screen.getByText('昨天 12:03')).toBeInTheDocument()
  vi.useRealTimers()
})

test('an exam still waiting to be sent keeps the day it was taken', async () => {
  vi.useFakeTimers({ now: new Date('2026-03-02T04:00:00Z'), toFake: ['Date'] })
  localStorage.setItem('time-zone', 'Asia/Taipei')
  localStorage.setItem('unsaved-study', JSON.stringify([{ id: 'x', path: '/exam-results/a', method: 'PUT', body: { correct: 12, total: 20 }, day: '2026-03-01' }]))
  const stored = new Map<string, Response>()
  const cache = { put: async (key: string, response: Response) => void stored.set(key, response) }
  vi.stubGlobal('caches', { open: async () => cache, match: async (key: string) => stored.get(key)?.clone(), delete: async () => stored.clear() })
  await saveCopy('/offline-copy', { words: examWords, readings: [] })
  await saveCopy('/exam-results', { results: [] })
  replies['PUT /api/exam-results'] = [{ status: 503, body: {} }]
  open('/exam')
  expect(await screen.findByText(/20 題答對 12 題/)).toHaveTextContent('昨天')
  vi.useRealTimers()
})

test('an exam after midnight on an earlier day is written with the date it really was', async () => {
  vi.useFakeTimers({ now: new Date('2026-03-08T04:00:00Z'), toFake: ['Date'] })
  localStorage.setItem('time-zone', 'Asia/Taipei')
  const taken = (id: string, date: string, submittedAt: string) => ({ id, date, submittedAt, correct: 18, total: 20 })
  const results = [taken('d', '2026-03-06', '2026-03-06T16:24:00Z'), taken('c', '2026-03-02', '2026-03-02T04:03:00Z'), taken('b', '2026-03-01', '2026-03-01T16:24:00Z'), taken('a', '2026-03-01', '2026-03-01T04:03:00Z')]
  replies['GET /api/offline-copy'] = [{ status: 200, body: { words: examWords, readings: [] } }]
  replies['GET /api/exam-results'] = [{ status: 200, body: { results } }]
  open('/exam')
  expect(await screen.findByText('3 月 7 日（六）')).toBeInTheDocument()
  expect(screen.getByText('3 月 2 日（一） 12:03')).toBeInTheDocument()
  expect(screen.getByText('3 月 2 日（一） 00:24')).toBeInTheDocument()
  expect(screen.getByText('3 月 1 日（日）')).toBeInTheDocument()
  expect(screen.queryByText(/半夜/)).not.toBeInTheDocument()
  vi.useRealTimers()
})

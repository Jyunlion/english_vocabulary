import { act, fireEvent, cleanup, render, screen, waitFor, waitForElementToBeRemoved, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import type { StudiedWord } from '@/features/book/api'
import { keptExam, missedWordIds } from '@/features/learned/exam'
import { answer, keepPractice, readingPath, startPractice } from '@/features/learned/kept-practice'
import { keepSession } from '@/features/study/kept-session'
import { startSession, type Queue } from '@/features/study/session'
import { signedOutEvent } from '@/lib/api'
import type { Section, Word } from '@/lib/book'
import type { Summary } from '@/lib/summary'
import { studyDay } from '@/lib/kept-today'
import { promptFor } from '@/lib/review-style'
import { App } from './app'

type Reply = { status: number; body?: unknown }


const section: Section = { id: 1, part: 1, group: '測試字首', affix: 're-', variants: [], meaning: 'again' }
const word: Word = {
  id: 7,
  sectionId: 1,
  headword: 'refillable',
  page: 1,
  track: 1,
  note: '',
  story: null,
  pronunciations: ['riˈfɪləbl̩'],
  audio: null,
  parts: [
    { form: 're', meaning: 'again', kind: 'prefix' },
    { form: 'fill', meaning: 'fill', kind: 'root' },
    { form: 'able', meaning: 'able', kind: 'suffix' },
  ],
  senses: [{ partOfSpeech: '形', meaning: '可重新裝填的' }],
  related: [],
  examples: [{ text: 'This pen is refillable.', translation: '這枝筆可以換筆芯。', focus: ['refillable'], audio: null }],
}
const summary: Summary = {
  date: '2026-03-10',
  reviewsDue: 1,
  reviewsInRound: 1,
  roundFinished: false,
  newInRound: 0,
  daysToFinish: 0,
  repeatsInRound: 0,
  toRecall: 0,
  extraWordsPaused: false,
  newGoal: 10,
  introducedToday: 0,
  knownToday: 0,
  reviewedToday: 0,
  dueTomorrow: 2,
  newPerDay: 10,
  reviewsPerRound: 30,
  streak: 3,
  days: [{ date: '2026-03-10', active: false }],
  wordCount: 20,
  learnedCount: 5,
  notIntroduced: 15,
  learnedThroughPage: 0,
  backupOverdue: false,
  sectionsFinished: [],
  startedOn: '2026-01-05',
  activeDayCount: 40,
  firmCount: 12,
  forgottenCount: 0,
  activeLately: 0,
  latelyDays: 0,
  daysToFinishAtPace: 0,
}

const noRelatedTerms = { size: { headwords: 1, derivatives: 0, synonyms: 0 }, remembered: 0, waiting: 0, terms: [], words: [] }
const reviewed = { status: 200, body: { dueOn: '2026-03-13', next: { recalled: 3, easy: 9 } } }

let replies: Record<string, Reply[]>
let requests: { key: string; body: unknown }[]

beforeEach(() => {
  requests = []
  replies = {
    'GET /api/session': [{ status: 204 }],
    'PUT /api/practice-answers': [{ status: 204 }],
    'DELETE /api/practice-answers': [{ status: 204 }],
    'GET /api/summary': [{ status: 200, body: summary }],
    'GET /api/readings': [{ status: 200, body: { readings: [] } }],
    'GET /api/glosses': [{ status: 200, body: { glosses: { pen: '筆' } } }],
    'GET /api/saved-words': [{ status: 200, body: { words: [] } }],
    'GET /api/exam-results': [{ status: 200, body: { results: [] } }],
    'GET /api/guides': [{ status: 200, body: { guides: [] } }],
    'GET /api/related-terms': [{ status: 200, body: noRelatedTerms }],
    'GET /api/affixes': [{ status: 200, body: { affixes: [] } }],
    'GET /api/queue': [{ status: 200, body: { items: [{ mode: 'review', word, section, next: { recalled: 3, easy: 9 } }], learnedToday: 0, recalledToday: 0, spare: [], knownToday: 0 } }],
  }
  vi.stubGlobal('scrollTo', vi.fn())
  vi.spyOn(Math, 'random').mockReturnValue(0)
  Element.prototype.scrollIntoView = vi.fn()
  vi.stubGlobal('fetch', async (url: string, init: RequestInit = { method: 'GET' }) => {
    const key = `${init.method} ${url.replace(/(reviews|known|practice-answers|exam-results)\/.+/, '$1')}`
    requests.push({ key: `${init.method} ${url}`, body: typeof init.body === 'string' ? JSON.parse(init.body) : init.body })
    const queue = replies[key]
    if (!queue) throw new Error(`unexpected request ${key}`)
    const reply = queue.length > 1 ? queue.shift()! : queue[0]
    return new Response(reply.body === undefined ? null : JSON.stringify(reply.body), { status: reply.status })
  })
})

afterEach(() => {
  cleanup()
  localStorage.clear()
  vi.unstubAllGlobals()
  window.history.replaceState(null, '', '/')
})

const practiceAnswers = '/api/practice-answers/'

function changesSent() {
  return requests.map(({ key }) => key).filter((key) => !key.startsWith('GET') && !key.includes(practiceAnswers))
}

function answersCounted() {
  const answers = new Set<string>()
  for (const { key } of requests.filter(({ key }) => key.includes(practiceAnswers))) {
    const [method, path] = key.split(' ')
    if (method === 'PUT') answers.add(path)
    else expect(answers.delete(path)).toBe(true)
  }
  return answers.size
}

function open(path: string) {
  window.history.replaceState(null, '', path)
  return render(<App />)
}

test('signing in shows why a password was refused, then opens today', async () => {
  replies['GET /api/session'] = [{ status: 401, body: { detail: '請先登入。' } }]
  replies['POST /api/session'] = [{ status: 401, body: { detail: '密碼不對，請再輸入一次。' } }, { status: 204 }]
  open('/')
  await userEvent.type(await screen.findByLabelText('密碼'), 'guess')
  await userEvent.click(screen.getByRole('button', { name: '登入' }))
  expect(await screen.findByRole('alert')).toHaveTextContent('密碼不對')
  await userEvent.click(screen.getByRole('button', { name: '登入' }))
  expect(await screen.findByRole('heading', { name: '複習 1 個' })).toBeInTheDocument()
  expect(screen.getByRole('heading', { name: '連續 3 天' })).toBeInTheDocument()
})

test('plain words in an example can be looked up while studying', async () => {
  open('/study')
  await screen.findByRole('heading', { name: 'refillable' })
  await userEvent.keyboard(' ')
  await userEvent.click(await screen.findByText('pen'))
  expect(screen.getByRole('region', { name: '查「pen」' })).toHaveTextContent('筆')
  await userEvent.click(screen.getByRole('button', { name: '關閉' }))
  expect(screen.queryByRole('region', { name: '查「pen」' })).not.toBeInTheDocument()
})

test('a large backlog explains the round size', async () => {
  replies['GET /api/summary'] = [{ status: 200, body: { ...summary, reviewsDue: 180, reviewsInRound: 30 } }]
  open('/')
  expect(await screen.findByText('先複習最容易忘的。其他的之後幾天會輪到，不用一次補完。')).toBeInTheDocument()
})

test('today shows what was gained in the last week', async () => {
  replies['GET /api/summary'] = [{ status: 200, body: { ...summary, weekLearned: 12, weekFirm: 4 } }]
  open('/')
  expect(await screen.findByText('最近 7 天新學 12 個，記牢 4 個，預計隔三個星期還想得起來。')).toBeInTheDocument()
})

test('a growing backlog explains why there are fewer new words', async () => {
  replies['GET /api/summary'] = [{ status: 200, body: { ...summary, newPerDay: 10, reviewsDue: 90, reviewsInRound: 30, newInRound: 5, newGoal: 5 } }]
  open('/')
  expect(await screen.findByText('等著複習的比較多，今天的新單字從 10 個減為 5 個。')).toBeInTheDocument()
})

test('a day without reviews says when learned words come back', async () => {
  replies['GET /api/summary'] = [{ status: 200, body: { ...summary, reviewsDue: 0, reviewsInRound: 0, newInRound: 10, learnedCount: 10, introducedToday: 0, reviewedToday: 0, toRecall: 0 } }]
  open('/')
  expect(await screen.findByText(/今天沒有要複習的。學過的單字會在快忘記時再問你/)).toBeInTheDocument()
})

test('a word skipped as known is not counted as recalled', async () => {
  replies['GET /api/summary'] = [{ status: 200, body: { ...summary, newInRound: 5, introducedToday: 3, knownToday: 1, reviewedToday: 1 } }]
  open('/')
  expect(await screen.findByRole('link', { name: '繼續' })).toBeInTheDocument()
  expect(screen.queryByText(/今天已經回想/)).not.toBeInTheDocument()
})

test('words kept while reading are offered once the day is done', async () => {
  replies['GET /api/summary'] = [{ status: 200, body: { ...summary, reviewsDue: 0, reviewsInRound: 0, introducedToday: 5, reviewedToday: 5 } }]
  replies['GET /api/saved-words'] = [{ status: 200, body: { words: [{ id: 1, term: 'pen', meaning: '筆', sentence: '', focus: 'pen', isWaiting: true }] } }]
  open('/')
  expect(await screen.findByRole('link', { name: '練這 1 個' })).toHaveAttribute('href', '/practice/saved')
})

test('a new word that is already known skips the recall', async () => {
  replies['GET /api/queue'] = [{ status: 200, body: { items: [{ mode: 'learn', word, section, next: null }], learnedToday: 0, recalledToday: 0, spare: [], knownToday: 0 } }]
  replies['PUT /api/words/7/known'] = [{ status: 204 }]
  open('/study')
  await screen.findByRole('heading', { name: 'refillable' })
  await userEvent.keyboard('3')
  expect(await screen.findByText('今天有 1 個早就會了。')).toBeInTheDocument()
  expect(requests.filter(({ key }) => key.startsWith('PUT /api/words/7/'))).toHaveLength(1)
})

test('the first new word of a prefix introduces the prefix', async () => {
  const introduction = { translation: '再，重新', wordCount: 4 }
  const items = [
    { mode: 'learn', word, section, next: null, introduction },
    { mode: 'learn', word: { ...word, id: 8, headword: 'refit' }, section, next: null, introduction: null },
  ]
  replies['GET /api/queue'] = [{ status: 200, body: { items, learnedToday: 0, recalledToday: 0, spare: [], knownToday: 0 } }]
  replies['PUT /api/words/7/card'] = [{ status: 204 }]
  open('/study')
  expect(await screen.findByText('從這裡開始學新的字首，共 4 個單字')).toBeInTheDocument()
  expect(screen.getByText('再，重新')).toBeInTheDocument()
  await userEvent.keyboard(' ')
  expect(await screen.findByRole('heading', { name: 'refit' })).toBeInTheDocument()
  expect(screen.queryByText(/開始學新的字首/)).not.toBeInTheDocument()
})

test('reviews beyond the finished round wait until the new words are done', async () => {
  replies['GET /api/summary'] = [{ status: 200, body: { ...summary, reviewsDue: 7, reviewsInRound: 0, newInRound: 8, reviewedToday: 30 } }]
  open('/')
  expect(await screen.findByRole('heading', { name: '學 8 個新單字' })).toBeInTheDocument()
  expect(screen.getByText('複習今天做滿一輪了。其他的之後幾天會輪到，不用一次補完。')).toBeInTheDocument()
})

test('after a full round the start page says that resting is fine', async () => {
  replies['GET /api/summary'] = [{ status: 200, body: { ...summary, reviewsDue: 18, reviewsInRound: 18, roundFinished: true, reviewedToday: 40 } }]
  open('/')
  expect(await screen.findByRole('heading', { name: '今天的一輪做完了' })).toBeInTheDocument()
  expect(screen.getByRole('link', { name: '再複習 18 個' })).toBeInTheDocument()
})

test('an unfinished practice of a text is offered on the first page', async () => {
  const reading = { id: 3, title: 'A Quiet Morning', translation: '安靜的早晨', page: 9, extra: true, own: false, finished: true }
  const next = { ...reading, id: 4, title: 'A Long Walk', page: 1, finished: false }
  replies['GET /api/summary'] = [{ status: 200, body: { ...summary, learnedThroughPage: 8 } }]
  replies['GET /api/readings'] = [{ status: 200, body: { readings: [reading, next] } }]
  keepPractice(readingPath(3), answer(startPractice([{ id: 1 }, { id: 2 }] as StudiedWord[], 'word'), true))
  keepPractice('forgotten', answer(startPractice([{ id: 1 }] as StudiedWord[], 'word'), true))
  open('/')
  expect(await screen.findByRole('heading', { name: '今天的練習' })).toBeInTheDocument()
  expect(await screen.findByRole('link', { name: /接著練習，還剩 2 個/ })).toHaveAttribute('href', '/readings/3/practice')
  expect(screen.getByRole('link', { name: /常忘記的.*還剩 1 個/ })).toHaveAttribute('href', '/practice/forgotten')
  expect(screen.getByRole('link', { name: /A Long Walk/ })).toBeInTheDocument()
})

test('the answer stays hidden until asked for', async () => {
  open('/study')
  expect(await screen.findByRole('heading', { name: 'refillable' })).toBeInTheDocument()
  expect(screen.queryByText('可重新裝填的')).not.toBeInTheDocument()
  expect(screen.queryByRole('button', { name: /忘了/ })).not.toBeInTheDocument()
  await userEvent.keyboard(' ')
  expect(screen.getByText('可重新裝填的')).toBeInTheDocument()
  expect(screen.getByRole('list', { name: '構詞' })).toHaveTextContent('reagainfillfillableable')
})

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

test('the last forgotten word is hidden again and its next rating is a new one', async () => {
  replies['PUT /api/words/7/reviews'] = [{ status: 200, body: { dueOn: '2026-03-10', next: { recalled: 1, easy: 4 } } }]
  open('/study')
  await screen.findByRole('heading', { name: 'refillable' })
  await userEvent.keyboard(' 1')
  expect(await screen.findByRole('button', { name: '看答案' })).toBeInTheDocument()
  await userEvent.keyboard(' 2')
  expect(await screen.findByText('今天想起 1 個單字。')).toBeInTheDocument()
  const saves = requests.filter(({ key }) => key.startsWith('PUT'))
  expect(saves).toHaveLength(2)
  expect(saves[0].key).not.toBe(saves[1].key)
})

test('undoing a rating brings the word back with its answer and saves a new rating', async () => {
  replies['PUT /api/words/7/reviews'] = [reviewed]
  replies['DELETE /api/words/7/reviews'] = [{ status: 204 }]
  open('/study')
  await screen.findByRole('heading', { name: 'refillable' })
  expect(screen.queryByRole('button', { name: '復原上一次評分' })).not.toBeInTheDocument()
  await userEvent.keyboard(' 3')
  await userEvent.click(await screen.findByRole('button', { name: '復原上一次評分' }))
  expect(await screen.findByText('可重新裝填的')).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: '復原上一次評分' })).not.toBeInTheDocument()
  await userEvent.keyboard('2')
  expect(await screen.findByText('今天想起 1 個單字。')).toBeInTheDocument()
  const [first, second] = requests.filter(({ key }) => key.startsWith('PUT'))
  const undone = requests.filter(({ key }) => key.startsWith('DELETE'))
  expect(undone[0].key.replace('DELETE', 'PUT')).toBe(first.key)
  expect(second.key).not.toBe(first.key)
})

test('after finishing for the day, extra new words can be added', async () => {
  const finished = { ...summary, reviewsDue: 0, reviewsInRound: 0, introducedToday: 10, reviewedToday: 10 }
  replies['GET /api/summary'] = [{ status: 200, body: { ...finished, notIntroduced: 3 } }]
  replies['POST /api/extra-words'] = [{ status: 500, body: { detail: '伺服器出了問題。' } }, { status: 204 }]
  open('/')
  await userEvent.click(await screen.findByRole('button', { name: '再學 3 個新單字' }))
  expect(await screen.findByRole('alert')).toHaveTextContent('伺服器出了問題。')
  await userEvent.click(screen.getByRole('button', { name: '再學 3 個新單字' }))
  expect(await screen.findByRole('button', { name: '看答案' })).toBeInTheDocument()
  expect(window.location.pathname).toBe('/study')
})

test('the last words can be learned at once, even with reviews waiting', async () => {
  replies['GET /api/summary'] = [{ status: 200, body: { ...summary, reviewsDue: 70, reviewsInRound: 40, reviewsPerRound: 40, roundFinished: true, newInRound: 0, toRecall: 0, reviewedToday: 40, notIntroduced: 26 } }]
  replies['POST /api/extra-words'] = [{ status: 204 }]
  open('/')
  expect(await screen.findByText(/不用一次補完/)).toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: '把剩下的 26 個學完' }))
  expect(await screen.findByRole('button', { name: '看答案' })).toBeInTheDocument()
  expect(requests.find(({ key }) => key === 'POST /api/extra-words')?.body).toEqual({ count: 26 })
})

test('extra new words are not offered while there is work left', async () => {
  open('/')
  expect(await screen.findByRole('link', { name: '開始' })).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: /再學/ })).not.toBeInTheDocument()
})

test('searching replaces the section list and waits for typing to pause', async () => {
  replies['GET /api/sections'] = [{ status: 200, body: { sections: [{ ...section, wordCount: 1, learnedCount: 0, firmCount: 0 }] } }]
  replies['GET /api/words?q=r'] = [{ status: 200, body: { words: [], similar: false } }]
  replies['GET /api/words?q=refill'] = [{ status: 200, body: { words: [{ ...word, status: 'learning', known: false, dueInDays: 7, affix: 're-' }], similar: false } }]
  open('/book')
  expect(await screen.findByRole('heading', { name: 'Part 1' })).toBeInTheDocument()
  await userEvent.type(screen.getByRole('searchbox', { name: '搜尋單字' }), 'refill')
  expect(await screen.findByText('找到 1 個單字。')).toBeInTheDocument()
  expect(screen.getByText('refillable', { selector: 'summary span' })).toBeInTheDocument()
  expect(screen.queryByRole('heading', { name: 'Part 1' })).not.toBeInTheDocument()
  expect(requests.filter(({ key }) => key.includes('/words'))).toHaveLength(2)
  await userEvent.clear(screen.getByRole('searchbox'))
  expect(await screen.findByRole('heading', { name: 'Part 1' })).toBeInTheDocument()
})

test('a misspelled search offers words with a similar spelling', async () => {
  replies['GET /api/sections'] = [{ status: 200, body: { sections: [] } }]
  replies['GET /api/words?q=refilable'] = [{ status: 200, body: { words: [{ ...word, status: 'new', known: false, dueInDays: null, affix: 're-' }], similar: true } }]
  open('/book?q=refilable')
  expect(await screen.findByText('找不到「refilable」，拼法接近的有：')).toBeInTheDocument()
  expect(screen.getByText('refillable', { selector: 'summary span' })).toBeInTheDocument()
})

test('searching for a common word outside the book shows what it means', async () => {
  replies['GET /api/sections'] = [{ status: 200, body: { sections: [] } }]
  replies['GET /api/glosses'] = [{ status: 200, body: { glosses: { lamp: '燈' } } }]
  replies['GET /api/words?q=lamps'] = [{ status: 200, body: { words: [{ ...word, status: 'new', known: false, dueInDays: null, affix: 're-' }], similar: true } }]
  open('/book?q=lamps')
  expect(await screen.findByText('「lamps」不是這本書的單字，一般的意思是：燈')).toBeInTheDocument()
  expect(screen.queryByText(/拼法接近/)).not.toBeInTheDocument()
  expect(screen.queryByText('refillable')).not.toBeInTheDocument()
})

test('importing again shows what is there now and since when', async () => {
  replies['GET /api/audio'] = [{ status: 200, body: { tracks: [{ track: 1, hash: 'a' }] } }]
  replies['GET /api/imports'] = [
    { status: 200, body: { glossCount: 0, importedAt: null } },
    { status: 200, body: { glossCount: 8, importedAt: '2026-03-10T04:00:00Z' } },
  ]
  replies['POST /api/imports'] = [{ status: 200, body: { wordCount: 0, readingCount: 0, affixCount: 0, guideCount: 0, sentenceCount: 0, glossCount: 8 } }]
  open('/import')
  expect(await screen.findByText(/目前有/)).toHaveTextContent('1 個音檔。')
  expect(screen.queryByText(/單字檔上次在/)).not.toBeInTheDocument()
  await userEvent.upload(screen.getByLabelText('單字檔和音檔'), new File(['{}'], 'glosses.json', { type: 'application/json' }))
  expect(await screen.findByText(/單字檔上次在 3月10日/)).toBeInTheDocument()
  expect(screen.getByText(/目前有/)).toHaveTextContent('8 個常用字的意思')
})

test('restoring a backup asks first, then replaces the progress', async () => {
  replies['GET /api/audio'] = [{ status: 200, body: { tracks: [] } }]
  replies['PUT /api/backup'] = [{ status: 409, body: { detail: '備份裡有 1 個單字還沒匯入。' } }, { status: 204 }]
  open('/import')
  const picker = await screen.findByLabelText('備份檔')
  await userEvent.upload(picker, new File(['{"sections":[]}'], 'words.json', { type: 'application/json' }))
  expect(await screen.findByRole('alert')).toHaveTextContent('不是學習進度的備份檔')
  const backup = { version: 1, createdAt: '2026-03-09T04:00:00Z', newPerDay: 10, cards: [{ lastReviewedOn: '2026-03-08T00:00:00Z' }, { lastReviewedOn: null }] }
  await userEvent.upload(picker, new File([JSON.stringify(backup)], 'progress.json', { type: 'application/json' }))
  expect(await screen.findByText(/學過 1 個單字/)).toHaveTextContent('現在學過的 5 個單字會被取代')
  expect(requests.filter(({ key }) => key.startsWith('PUT'))).toEqual([])
  expect(screen.getByText(/會少 4 個學過的單字/)).toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: '還原' }))
  expect(await screen.findByRole('alert')).toHaveTextContent('還沒匯入')
  await userEvent.click(screen.getByRole('button', { name: '還原' }))
  expect(await screen.findByText('已還原學習進度。')).toBeInTheDocument()
})

test('an expired session returns to sign in', async () => {
  replies['GET /api/queue'] = [{ status: 401, body: { detail: '登入已過期。' } }]
  open('/study')
  expect(await screen.findByLabelText('密碼')).toBeInTheDocument()
})

test('a double tap does not rate a word before its answer is seen', async () => {
  replies['PUT /api/words/7/reviews'] = [reviewed]
  open('/study')
  const show = await screen.findByRole('button', { name: '看答案' })
  await new Promise((resolve) => setTimeout(resolve, 450))
  await userEvent.click(show)
  await userEvent.click(screen.getByRole('button', { name: /想起來了/ }))
  expect(requests.filter(({ key }) => key.startsWith('PUT'))).toHaveLength(0)
  await new Promise((resolve) => setTimeout(resolve, 450))
  await userEvent.click(screen.getByRole('button', { name: /想起來了/ }))
  expect(await screen.findByText('今天想起 1 個單字。')).toBeInTheDocument()
})

test('ratings left unsaved when the app closes are saved before the next queue is loaded', async () => {
  replies['PUT /api/words/7/reviews'] = [{ status: 503, body: {} }, reviewed]
  open('/study')
  await screen.findByRole('heading', { name: 'refillable' })
  await userEvent.keyboard(' 1')
  expect(await screen.findByText(/1 筆紀錄先存在這台裝置/)).toBeInTheDocument()
  cleanup()
  requests = []
  open('/study')
  await screen.findByRole('button', { name: '看答案' })
  const order = requests.map(({ key }) => key.replace(/(reviews|known)\/.+/, '$1'))
  expect(order.indexOf('PUT /api/words/7/reviews')).toBeGreaterThan(-1)
  expect(order.indexOf('PUT /api/words/7/reviews')).toBeLessThan(order.indexOf('GET /api/queue'))
})

test('a forgotten word shows when it returns once the server has answered', async () => {
  replies['PUT /api/words/7/reviews'] = [{ status: 200, body: { dueOn: '2026-03-10', next: { recalled: 1, easy: 4 } } }]
  open('/study')
  await screen.findByRole('heading', { name: 'refillable' })
  await userEvent.keyboard(' ')
  expect(screen.getByRole('button', { name: /很熟/ })).toHaveTextContent('9 天後')
  await userEvent.keyboard('1')
  await screen.findByRole('button', { name: '看答案' })
  await userEvent.keyboard(' ')
  expect(await screen.findByText('4 天後')).toBeInTheDocument()
})

test('an interrupted day shows what is left without mixing just learned words into the reviews', async () => {
  replies['GET /api/summary'] = [
    { status: 200, body: { ...summary, reviewsDue: 0, reviewsInRound: 0, newInRound: 6, toRecall: 4, introducedToday: 4, reviewedToday: 3 } },
  ]
  open('/')
  expect(await screen.findByRole('heading', { name: '學 6 個新單字，回想看過的 4 個' })).toBeInTheDocument()
  expect(screen.getByRole('link', { name: '繼續' })).toBeInTheDocument()
})

test('coming back to the book keeps the search', async () => {
  replies['GET /api/words?q=refill'] = [{ status: 200, body: { words: [{ ...word, status: 'learning', known: false, dueInDays: 7, affix: 're-' }] } }]
  open('/book?q=refill')
  expect(await screen.findByText('找到 1 個單字。')).toBeInTheDocument()
  expect(screen.getByRole('searchbox', { name: '搜尋單字' })).toHaveValue('refill')
})

test('the book opens at the group being studied, one group at a time', async () => {
  const sections = [
    { ...section, wordCount: 2, learnedCount: 2, firmCount: 0 },
    { ...section, id: 2, group: '測試字尾', affix: '-able', wordCount: 3, learnedCount: 1, firmCount: 0 },
  ]
  replies['GET /api/sections'] = [{ status: 200, body: { sections } }]
  open('/book')
  expect(await screen.findByRole('link', { name: /-able/ })).toBeInTheDocument()
  expect(screen.queryByRole('link', { name: /re-/ })).not.toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: /測試字首/ }))
  expect(screen.getByRole('link', { name: /re-/ })).toBeInTheDocument()
  expect(screen.queryByRole('link', { name: /-able/ })).not.toBeInTheDocument()
})

test('the pronunciation plays with the answer once auto play is turned on', async () => {
  const play = vi.fn(async () => {
    throw new DOMException('needs a tap first', 'NotAllowedError')
  })
  vi.stubGlobal(
    'Audio',
    class {
      src = ''
      pause() {}
      play = play
    },
  )
  vi.stubGlobal(
    'OfflineAudioContext',
    class {
      decodeAudioData = async () => ({ numberOfChannels: 1, length: 30, sampleRate: 10, getChannelData: () => new Float32Array(30) })
    },
  )
  URL.createObjectURL = () => 'blob:clip'
  URL.revokeObjectURL = vi.fn()
  replies['GET /api/audio/1'] = [{ status: 200, body: 'ID3' }]
  const spoken = { ...word, audio: { start: 1.5, end: 2.5 } }
  replies['GET /api/queue'][0].body = { items: [{ mode: 'review', word: spoken, section, next: { recalled: 3, easy: 9 } }], learnedToday: 0, recalledToday: 0, spare: [], knownToday: 0 }
  open('/')
  await userEvent.click(await screen.findByRole('checkbox', { name: '看到答案時自動播放發音' }))
  await userEvent.click(screen.getByRole('link', { name: '開始' }))
  await screen.findByRole('heading', { name: 'refillable' })
  expect(play).not.toHaveBeenCalled()
  await userEvent.keyboard(' ')
  await vi.waitFor(() => expect(play).toHaveBeenCalledOnce())
  await new Promise((resolve) => setTimeout(resolve, 20))
  expect(screen.queryByText('這段發音播不出來，請再按一次。')).not.toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: '播放發音' }))
  expect(await screen.findByText('這段發音播不出來，請再按一次。')).toBeInTheDocument()
})

test('playing a word for the first time offers to play the next ones by itself', async () => {
  vi.stubGlobal(
    'Audio',
    class {
      src = ''
      addEventListener() {}
      pause() {}
      play = () => Promise.resolve()
    },
  )
  const spoken = { ...word, audio: { start: 1.5, end: 2.5 } }
  replies['GET /api/queue'][0].body = { items: [{ mode: 'learn', word: spoken, section, next: null }], learnedToday: 0, recalledToday: 0, spare: [], knownToday: 0 }
  open('/study')
  await userEvent.click(await screen.findByRole('button', { name: '播放發音' }))
  await userEvent.click(screen.getByRole('checkbox', { name: '看到答案時自動播放發音' }))
  expect(localStorage.getItem('auto-play-pronunciation')).toBe('on')
  cleanup()
  open('/study')
  await userEvent.click(await screen.findByRole('button', { name: '播放發音' }))
  expect(screen.queryByRole('checkbox', { name: '看到答案時自動播放發音' })).not.toBeInTheDocument()
})

test('a round kept in an unknown shape is replaced by the one from the server', async () => {
  localStorage.setItem('study-round', JSON.stringify({ day: studyDay(), value: {} }))
  open('/study')
  expect(await screen.findByRole('heading', { name: 'refillable' })).toBeInTheDocument()
})

test('coming back after a while shows the round as it is on the server', async () => {
  const visibility = vi.spyOn(document, 'visibilityState', 'get')
  const switchTo = (state: DocumentVisibilityState) => {
    visibility.mockReturnValue(state)
    act(() => void document.dispatchEvent(new Event('visibilitychange')))
  }
  vi.useFakeTimers({ toFake: ['Date'] })
  open('/study')
  await screen.findByRole('heading', { name: 'refillable' })
  replies['GET /api/queue'][0].body = { items: [{ mode: 'review', word: { ...word, id: 8, headword: 'replayable' }, section, next: { recalled: 3, easy: 9 } }], learnedToday: 0, recalledToday: 1, spare: [], knownToday: 0 }
  switchTo('hidden')
  vi.setSystemTime(Date.now() + 60_000)
  switchTo('visible')
  expect(screen.getByRole('heading', { name: 'refillable' })).toBeInTheDocument()
  switchTo('hidden')
  vi.setSystemTime(Date.now() + 11 * 60_000)
  switchTo('visible')
  expect(await screen.findByRole('heading', { name: 'replayable' })).toBeInTheDocument()
  visibility.mockRestore()
  vi.useRealTimers()
})

test('a review asked by sound can show the word instead', async () => {
  localStorage.setItem('review-with-sentences', 'mixed')
  const soundId = [1, 2, 3].find((id) => promptFor({ word: { id, audio: {} }, next: { recalled: 9 } }, 'mixed') === 'sound')!
  const item = { mode: 'review', word: { ...word, id: soundId, audio: { start: 0, end: 1 } }, section, next: { recalled: 9, easy: 20 } }
  replies['GET /api/queue'][0].body = { items: [item], learnedToday: 0, recalledToday: 0, spare: [], knownToday: 0 }
  open('/study')
  await screen.findByText('聽到的是哪個字？什麼意思？')
  expect(screen.queryByRole('heading', { name: 'refillable' })).not.toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: '今天不方便聽，改看單字' }))
  expect(screen.getByRole('heading', { name: 'refillable' })).toBeInTheDocument()
  expect(screen.getByText('是什麼意思？')).toBeInTheDocument()
  cleanup()
  open('/study')
  expect(await screen.findByRole('heading', { name: 'refillable' })).toBeInTheDocument()
})

test('a forgotten word says when it is asked again', async () => {
  const asked = (id: number, headword: string) => ({ mode: 'review', word: { ...word, id, headword }, section, next: { recalled: 3, easy: 9 } })
  replies['GET /api/queue'][0].body = { items: [asked(7, 'refillable'), asked(8, 'replayable')], learnedToday: 0, recalledToday: 0, spare: [], knownToday: 0 }
  replies['PUT /api/words/7/reviews'] = [reviewed]
  open('/study')
  expect(await screen.findByText('是什麼意思？')).toBeInTheDocument()
  await userEvent.keyboard(' ')
  expect(screen.queryByText('是什麼意思？')).not.toBeInTheDocument()
  await userEvent.keyboard('1')
  expect(await screen.findByRole('heading', { name: 'replayable' })).toBeInTheDocument()
  expect(screen.getByText(/等一下會再問一次/)).toHaveTextContent('refillable 等一下會再問一次。')
  await waitFor(() => expect(requests.some(({ key }) => key.startsWith('PUT /api/words/7/reviews'))).toBe(true))
})

test('extra words left for later do not undo a finished day', async () => {
  replies['GET /api/summary'] = [{ status: 200, body: { ...summary, reviewsDue: 0, reviewsInRound: 0, newInRound: 5, introducedToday: 10, reviewedToday: 10 } }]
  open('/')
  expect(await screen.findByRole('heading', { name: '今天的份做完了' })).toBeInTheDocument()
  expect(screen.getByRole('link', { name: '學這 5 個' })).toBeInTheDocument()
})

test('ratings that lead to the same day are not both offered', async () => {
  replies['GET /api/queue'][0].body = { items: [{ mode: 'review', word, section, next: { recalled: 1, easy: 1 } }], learnedToday: 0, recalledToday: 0, spare: [], knownToday: 0 }
  open('/study')
  await screen.findByRole('heading', { name: 'refillable' })
  await userEvent.keyboard(' ')
  expect(screen.getByRole('button', { name: /想起來了/ })).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: /很熟/ })).not.toBeInTheDocument()
})

test('learned words are listed by day, with the often forgotten ones', async () => {
  replies['GET /api/learned'] = [
    {
      status: 200,
      body: {
        today: '2026-03-10',
        days: [{ date: '2026-03-09', words: [{ ...word, status: 'learning', known: false, dueInDays: 7 }] }],
        oftenForgotten: [{ ...word, status: 'learning', known: false, dueInDays: 7, times: 3 }],
        lookalikes: [{ ...word, id: 8, headword: 'refutable', status: 'learning', known: false, dueInDays: 7, looksLike: 'refillable' }],
        recall: { reviewed: 40, remembered: 36 },
        recallBefore: { reviewed: 20, remembered: 16 },
        firmCount: 12,
        upcoming: [{ date: '2026-03-11', count: 4 }],
      },
    },
  ]
  open('/')
  await userEvent.click(await screen.findByRole('link', { name: '看學過的單字' }))
  expect(await screen.findByRole('heading', { name: '昨天' })).toBeInTheDocument()
  expect(screen.getByRole('heading', { name: '最近 30 天記得 90%' })).toBeInTheDocument()
  expect(screen.getByText(/再前 30 天是 80%，進步了 10%/)).toBeInTheDocument()
  expect(screen.getByText(/已經記牢 12 個/)).toBeInTheDocument()
  expect(screen.getByRole('heading', { name: '常忘記的' })).toBeInTheDocument()
  expect(screen.getByText('忘過 3 次')).toBeInTheDocument()
  expect(screen.getByRole('heading', { name: '容易搞混的' })).toBeInTheDocument()
  expect(screen.getByText('像 refillable')).toBeInTheDocument()
})

test('practicing forgotten words repeats the unsure ones and leaves the reviews alone', async () => {
  const other = { ...word, id: 8, headword: 'reusable' }
  replies['GET /api/learned'] = [
    { status: 200, body: { today: '2026-03-10', days: [], lookalikes: [], oftenForgotten: [word, other].map((item) => ({ ...item, status: 'learning', known: false, dueInDays: 7, times: 2 })) } },
  ]
  replies['POST /api/reviews'] = [{ status: 204 }]
  open('/practice/forgotten')
  await userEvent.click(await screen.findByRole('button', { name: '看英文，想意思' }))
  await screen.findByRole('heading', { name: 'refillable' })
  await userEvent.keyboard(' 1')
  await screen.findByRole('heading', { name: 'reusable' })
  await userEvent.keyboard(' 2')
  await screen.findByRole('heading', { name: 'refillable' })
  await userEvent.keyboard(' 2')
  expect(await screen.findByRole('heading', { name: '練習完了' })).toBeInTheDocument()
  await waitFor(() => expect(answersCounted()).toBe(3))
  expect(changesSent()).toEqual([])
  await userEvent.click(screen.getByRole('link', { name: '回到今天' }))
  await userEvent.click(await screen.findByRole('link', { name: '常忘記的這一輪做完了，其中還不熟的有 1 個' }))
  await userEvent.click(await screen.findByRole('button', { name: '明天複習這 1 個' }))
  expect(await screen.findByText('好，明天會先複習這幾個。')).toBeInTheDocument()
  expect(requests.at(-1)?.body).toEqual({ wordIds: [word.id] })
})

test('practicing from a sentence hides the word until the answer is shown', async () => {
  replies['GET /api/learned'] = [
    { status: 200, body: { today: '2026-03-10', days: [{ date: '2026-03-09', words: [{ ...word, status: 'learning', known: false, dueInDays: 7 }] }], lookalikes: [], oftenForgotten: [] } },
  ]
  open('/practice/2026-03-09')
  await userEvent.click(await screen.findByRole('button', { name: '看例句，想單字' }))
  expect(await screen.findByText('這枝筆可以換筆芯。')).toBeInTheDocument()
  expect(screen.getByRole('img', { name: '空格，r 開頭' })).toBeInTheDocument()
  expect(screen.getByText('空格裡有 10 個字母。')).toBeInTheDocument()
  expect(document.body).not.toHaveTextContent('refillable')
  await userEvent.keyboard(' ')
  expect(screen.getByRole('heading', { name: 'refillable' })).toBeInTheDocument()
})

test('a reading looks up its words in place and shows a translation on request', async () => {
  replies['GET /api/readings/3'] = [
    {
      status: 200,
      body: {
        id: 3,
        title: 'Two Pens',
        translation: '兩枝筆',
        page: 40,
        extra: false,
        finished: false,
        paragraphs: [{ text: 'Pen affairs affect a refillable pen.', translation: '筆的事。', focus: ['refillable', 'affair'] }],
      },
    },
  ]
  const related = { relation: 'derivative', term: 'refillable', partOfSpeech: '形', meaning: '可補充的' }
  replies['GET /api/words?q=refillable'] = [
    { status: 200, body: { words: [{ ...word, headword: 'fill', status: 'new', known: false, dueInDays: null, affix: 'fill', via: related }], similar: false } },
  ]
  open('/readings/3')
  await userEvent.click(await screen.findByRole('button', { name: 'refillable' }))
  expect(await screen.findByText(/可補充的/)).toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: '關閉' }))
  expect(screen.queryByText(/可補充的/)).not.toBeInTheDocument()
  await userEvent.click(screen.getByText('Pen'))
  expect(screen.getByRole('region', { name: '查「Pen」' })).toHaveTextContent('筆')
  await userEvent.click(screen.getByRole('button', { name: '關閉' }))
  expect(screen.queryByRole('button', { name: 'affair' })).not.toBeInTheDocument()
  expect(screen.queryByText('筆的事。')).not.toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: '看翻譯' }))
  expect(screen.getByText('筆的事。')).toBeInTheDocument()
})

test('an extra reading is offered once its words are learned, until it is finished', async () => {
  const titles = [
    { id: 1, title: 'From The Book', translation: '書裡的', page: 1, extra: false, finished: false },
    { id: 2, title: 'Two Pens', translation: '兩枝筆', page: 5, extra: true, finished: false },
    { id: 3, title: 'Three Pens', translation: '三枝筆', page: 9, extra: true, finished: false },
  ]
  const [, twoPens, threePens] = titles
  const finished = { ...twoPens, finished: true }
  replies['GET /api/summary'] = [{ status: 200, body: { ...summary, learnedThroughPage: 8 } }]
  replies['GET /api/readings'] = [{ status: 200, body: { readings: titles } }, { status: 200, body: { readings: [finished, threePens] } }]
  const paragraphs = [{ text: 'Two pens.', translation: '兩枝筆。', focus: [] }]
  replies['GET /api/readings/2'] = [{ status: 200, body: { ...twoPens, paragraphs } }, { status: 200, body: { ...finished, paragraphs } }]
  replies['PUT /api/readings/2/finished'] = [{ status: 204 }]
  open('/')
  await userEvent.click(await screen.findByRole('link', { name: /Two Pens/ }))
  await userEvent.click(await screen.findByRole('button', { name: '讀完了' }))
  replies['GET /api/readings/2/words'] = [{ status: 200, body: { words: [{ ...word, status: 'learning', known: false, dueInDays: 7 }] } }]
  await userEvent.click(await screen.findByRole('link', { name: '練習這篇的單字' }))
  await userEvent.click(await screen.findByRole('button', { name: '看英文，想意思' }))
  expect(screen.getByRole('heading', { name: 'refillable' })).toBeInTheDocument()
  await userEvent.keyboard(' ')
  await userEvent.keyboard('1')
  await userEvent.click(screen.getByRole('link', { name: '離開，進度已保留' }))
  await userEvent.click(await screen.findByRole('link', { name: '回今天' }))
  await screen.findByRole('link', { name: '開始' })
  expect(screen.getByRole('link', { name: /Two Pens/ })).toHaveAttribute('href', '/readings/2/practice')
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
  replies['GET /api/summary'] = [{ status: 200, body: { ...summary, reviewsDue: 0, reviewsInRound: 0, introducedToday: 10 } }]
  const first = open('/')
  await screen.findByRole('heading', { name: '今天的份做完了' })
  first.unmount()
  vi.stubGlobal('fetch', () => Promise.reject(new TypeError('offline')))
  open('/')
  expect(screen.getByRole('heading', { name: '今天的份做完了' })).toBeInTheDocument()
  expect(await screen.findByText('現在連不上，先顯示上次連線時的內容。')).toBeInTheDocument()
})

test('a word lists the others that share its root', async () => {
  replies['GET /api/words/7/families'] = [
    { status: 200, body: { families: [{ form: 'fill', kind: 'root', meaning: 'fill', translation: '填滿', words: [{ id: 21, headword: 'refill', meaning: '補充', learned: true }] }], lookalikes: [{ id: 22, headword: 'refutable', meaning: '可反駁的', learned: false }], paired: [] } },
  ]
  open('/study')
  await screen.findByRole('heading', { name: 'refillable' })
  await userEvent.keyboard(' ')
  await userEvent.click(screen.getByText('同字根、容易搞混的單字'))
  expect(await screen.findByRole('button', { name: /refutable/ })).toBeInTheDocument()
  expect((await screen.findByText('refill')).closest('li')).toHaveTextContent('refill補充學過')
  expect(screen.getByText('填滿').closest('h2')).toHaveTextContent('fillfill填滿')
})

test('a word can be put together with another one that gets mixed up', async () => {
  const none = { families: [], lookalikes: [], paired: [] }
  replies['GET /api/words/7/families'] = [
    { status: 200, body: none },
    { status: 200, body: { ...none, paired: [{ id: 9, headword: 'remake', meaning: '重做', learned: true }] } },
    { status: 200, body: none },
  ]
  replies['GET /api/words?q=rema'] = [{ status: 200, body: { words: [{ ...word, status: 'new', known: false, dueInDays: null }, { ...word, id: 9, headword: 'remake', status: 'new', known: false, dueInDays: null }], similar: false } }]
  replies['PUT /api/words/7/pairs/9'] = [{ status: 204 }]
  replies['DELETE /api/words/7/pairs/9'] = [{ status: 204 }]
  open('/study')
  await screen.findByRole('heading', { name: 'refillable' })
  await userEvent.keyboard(' ')
  await userEvent.click(screen.getByText('同字根、容易搞混的單字'))
  await userEvent.click(await screen.findByRole('button', { name: '加一個我會搞混的單字' }))
  await userEvent.type(screen.getByRole('searchbox', { name: '和哪個單字搞混？' }), 'p12{Backspace>3/}rema')
  await userEvent.click(await screen.findByRole('button', { name: /remake.*加入/ }))
  expect(await screen.findByRole('heading', { name: '我會搞混的' })).toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: '拿掉 remake' }))
  await vi.waitFor(() => expect(screen.queryByRole('heading', { name: '我會搞混的' })).not.toBeInTheDocument())
  replies['PUT /api/words/7/pairs/9'] = [{ status: 204 }]
  await userEvent.click(screen.getByRole('button', { name: '加回來' }))
})

test('the learned words of one prefix can be practised together', async () => {
  const words = [
    { ...word, status: 'learning', known: false, dueInDays: 7 },
    { ...word, id: 8, headword: 'refit', status: 'learning', known: false, dueInDays: 7 },
    { ...word, id: 9, headword: 'remake', status: 'new', known: false, dueInDays: null },
  ]
  replies['GET /api/sections/1'] = [{ status: 200, body: { id: 1, part: 1, group: '表示「再」的字首', affix: 're-', variants: [], meaning: 'again', words } }]
  open('/book/1')
  await userEvent.click(await screen.findByRole('link', { name: '練習學過的 2 個' }))
  await userEvent.click(await screen.findByRole('button', { name: '看英文，想意思' }))
  expect(screen.getByText('還剩 2 個')).toBeInTheDocument()
  await userEvent.keyboard(' 2')
  cleanup()
  open('/')
  expect(await screen.findByRole('link', { name: /re-.*還剩 1 個/ })).toHaveAttribute('href', '/book/1/practice')
})

test('the related terms of learned words can be practised from the word they come from', async () => {
  replies['DELETE /api/related-terms/refillability'] = [{ status: 204 }]
  const related = [{ relation: 'derivative', term: 'refillability', partOfSpeech: '名', meaning: '可補充的特性' }]
  replies['GET /api/sections/1'] = [
    { status: 200, body: { id: 1, part: 1, group: '表示「再」的字首', affix: 're-', variants: [], meaning: 'again', words: [{ ...word, related, status: 'learning', known: false, dueInDays: 7 }] } },
  ]
  open('/book/1')
  await userEvent.click(await screen.findByRole('link', { name: '練習衍生字和同義字 1 個' }))
  expect(await screen.findByRole('heading', { name: '要怎麼練習？' })).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: '看例句，想單字' })).not.toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: '看中文和相關的單字，想這個字' }))
  expect(screen.getByText('可補充的特性')).toBeInTheDocument()
  expect(screen.getByText('refillable')).toBeInTheDocument()
  expect(document.body).not.toHaveTextContent('refillability')
  await userEvent.keyboard(' ')
  expect(screen.getByRole('heading', { name: 'refillability' })).toBeInTheDocument()
  await userEvent.keyboard('1')
  await screen.findByText('可補充的特性')
  await userEvent.keyboard(' 2')
  expect(await screen.findByRole('heading', { name: '練習完了' })).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: /明天複習/ })).not.toBeInTheDocument()
  await waitFor(() => expect(changesSent()).toEqual(['DELETE /api/related-terms/refillability']))
  cleanup()
  open('/')
  expect(await screen.findByRole('link', { name: /re- 的衍生字和同義字/ })).toHaveAttribute('href', '/book/1/related/practice')
})

test('remembered related terms are saved and the others are asked again', async () => {
  const related = ['refillability', 'refiller'].map((term) => ({ relation: 'derivative', term, partOfSpeech: '名', meaning: `${term} 的意思` }))
  const body = { size: { headwords: 1704, derivatives: 876, synonyms: 601 }, remembered: 5, waiting: 2, terms: ['refillability', 'refiller'], words: [{ ...word, related, status: 'learning', known: false, dueInDays: 7 }] }
  replies['GET /api/summary'] = [{ status: 200, body: { ...summary, reviewsDue: 0, reviewsInRound: 0, reviewedToday: 4 } }]
  replies['GET /api/related-terms'] = [{ status: 200, body }]
  for (const term of body.terms) {
    replies[`PUT /api/related-terms/${term}`] = [{ status: 204 }]
    replies[`DELETE /api/related-terms/${term}`] = [{ status: 204 }]
  }
  open('/')
  await userEvent.click(await screen.findByRole('link', { name: '練這 2 個' }))
  await userEvent.click(await screen.findByRole('button', { name: '看英文，想意思' }))
  const asked = screen.getByRole('heading', { level: 1 }).textContent
  const other = body.terms.find((term) => term !== asked)
  await userEvent.keyboard(' 1')
  await screen.findByRole('heading', { name: other })
  await userEvent.keyboard(' 2')
  await screen.findByRole('heading', { name: asked! })
  await userEvent.click(screen.getByRole('button', { name: '復原上一次評分' }))
  await userEvent.keyboard('2')
  await screen.findByRole('heading', { name: asked! })
  await userEvent.keyboard(' 2')
  expect(await screen.findByRole('heading', { name: '練習完了' })).toBeInTheDocument()
  await waitFor(() =>
    expect(changesSent()).toEqual([
      `DELETE /api/related-terms/${asked}`,
      `PUT /api/related-terms/${other}`,
      `DELETE /api/related-terms/${other}`,
      `PUT /api/related-terms/${other}`,
    ]),
  )
  await waitFor(() => expect(answersCounted()).toBe(3))
})

test('a synonym can be picked out of four, and a wrong pick is asked again', async () => {
  const related = [{ relation: 'synonym', term: 'top up', partOfSpeech: '', meaning: '加滿' }]
  const choices = { 'top up': [{ term: 'cut down', meaning: '減少' }, { term: 'give in', meaning: '讓步' }, { term: 'look out', meaning: '小心' }] }
  replies['GET /api/related-terms'] = [
    { status: 200, body: { ...noRelatedTerms, waiting: 1, terms: ['top up'], words: [{ ...word, related, status: 'learning', known: false, dueInDays: 7 }], choices } },
  ]
  replies['DELETE /api/related-terms/top%20up'] = [{ status: 204 }]
  open('/practice/related')
  await userEvent.click(await screen.findByRole('button', { name: '四個選一個，像考試那樣' }))
  expect(screen.getByRole('heading', { name: '和 refillable 意思最接近的是哪一個？' })).toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: 'look out' }))
  await userEvent.click(screen.getByRole('button', { name: /復原/ }))
  expect(screen.queryByRole('status')).not.toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: 'give in' }))
  expect(screen.getByRole('status')).toHaveTextContent('答錯了')
  expect(screen.getByLabelText('正確答案').parentElement).toHaveTextContent('top up')
  await userEvent.click(screen.getByRole('button', { name: '下一個' }))
  await userEvent.click(await screen.findByRole('button', { name: 'top up' }))
  expect(screen.getByRole('status')).toHaveTextContent('答對了')
  await userEvent.click(screen.getByRole('button', { name: '下一個' }))
  expect(await screen.findByRole('heading', { name: '練習完了' })).toBeInTheDocument()
  await waitFor(() => expect(changesSent()).toEqual(['DELETE /api/related-terms/top%20up']))
})

test('a sentence never read before is completed with one of four words', async () => {
  const forgotten = [['refillable', '可重新裝填的'], ['lamp', '燈'], ['river', '河流'], ['chair', '椅子']].map(([headword, meaning], index) => ({
    ...word,
    id: 7 + index,
    headword,
    senses: [{ partOfSpeech: '名', meaning }],
    newSentence: { text: `I like this ${headword}.`, translation: `我喜歡這個${meaning}。`, focus: [headword] },
    status: 'learning',
    known: false,
    dueInDays: 7,
    times: 2,
  }))
  replies['GET /api/learned'] = [{ status: 200, body: { today: '2026-03-10', days: [], lookalikes: [], oftenForgotten: forgotten } }]
  open('/practice/forgotten')
  expect(await screen.findByRole('button', { name: '混著問，每個單字換一種問法' })).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: '四個選一個，填進沒讀過的句子' })).not.toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: /^其他 \d 種練法$/ }))
  await userEvent.click(screen.getByRole('button', { name: '四個選一個，填進沒讀過的句子' }))
  expect(screen.getByRole('heading', { name: '空格裡是哪一個單字？' })).toBeInTheDocument()
  expect(screen.getByRole('img', { name: '空格' })).toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: '看句子的中文' }))
  const translation = screen.getByText(/我喜歡這個/).textContent
  const answer = forgotten.find(({ newSentence }) => newSentence.translation === translation)!
  await userEvent.click(screen.getByRole('button', { name: answer.headword }))
  expect(screen.getByRole('status')).toHaveTextContent('答對了')
  await userEvent.click(screen.getByRole('button', { name: '下一個' }))
  expect(screen.queryByText(/我喜歡這個/)).not.toBeInTheDocument()
  expect(screen.getByText('還剩 3 個')).toBeInTheDocument()
})

test('learned prefixes and roots are practised from the table until they are remembered', async () => {
  const listed = [['re-', '再'], ['lum', '光'], ['port', '帶'], ['sub-', '下面'], ['tele-', '遠']].map(([affix, translation], index) => ({
    affix,
    translation,
    variants: [],
    meaning: `idea${'abcde'[index]}`,
    sectionId: index + 1,
    learned: index < 2,
    timesForgotten: index,
    isWaiting: index < 2,
    sample: { headword: `sample${index}`, parts: [], senses: [{ partOfSpeech: '名', meaning: `例字${index}` }] },
  }))
  replies['GET /api/affixes'] = [{ status: 200, body: { affixes: listed } }]
  replies['PUT /api/affixes/re-/remembered'] = [{ status: 204 }]
  replies['DELETE /api/affixes/lum/remembered'] = [{ status: 204 }]
  open('/affixes')
  await userEvent.click(await screen.findByRole('link', { name: '練習學過的 2 個' }))
  expect(screen.queryByRole('button', { name: /想單字/ })).not.toBeInTheDocument()
  await userEvent.click(await screen.findByRole('button', { name: '四個選一個，像考試那樣' }))
  const asked = () => listed.find(({ affix }) => screen.getByRole('heading', { level: 1 }).textContent?.startsWith(affix))!
  for (let turn = 0; turn < 3; turn++) {
    const { affix, translation, sample } = asked()
    const isMissed = affix === 'lum' && !changesSent().includes('DELETE /api/affixes/lum/remembered')
    await userEvent.click(screen.getAllByRole('button', { name: isMissed ? /^(帶|下面|遠)$/ : translation })[0])
    expect(screen.getByText(sample.headword)).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: '下一個' }))
    if (isMissed) await waitFor(() => expect(changesSent()).toContain('DELETE /api/affixes/lum/remembered'))
  }
  expect(await screen.findByRole('heading', { name: '練習完了' })).toBeInTheDocument()
  expect(screen.getByRole('link', { name: '回到一覽表' })).toHaveAttribute('href', '/affixes')
  await waitFor(() => expect(changesSent().toSorted()).toEqual(['DELETE /api/affixes/lum/remembered', 'PUT /api/affixes/re-/remembered']))
})

test('often forgotten words can be picked out of four meanings', async () => {
  const forgotten = [['refillable', '可重新裝填的'], ['lamp', '燈'], ['river', '河流'], ['chair', '椅子']].map(([headword, meaning], index) => ({
    ...word,
    id: 7 + index,
    headword,
    senses: [{ partOfSpeech: '名', meaning }],
    status: 'learning',
    known: false,
    dueInDays: 7,
    times: 2,
  }))
  replies['GET /api/learned'] = [{ status: 200, body: { today: '2026-03-10', days: [], lookalikes: [], oftenForgotten: forgotten } }]
  open('/practice/forgotten')
  await userEvent.click(await screen.findByRole('button', { name: '四個選一個，像考試那樣' }))
  const asked = screen.getByRole('heading', { level: 1 }).textContent
  const answer = forgotten.find(({ headword }) => asked?.startsWith(headword))!
  await userEvent.click(screen.getByRole('button', { name: answer.senses[0].meaning }))
  expect(screen.getByRole('status')).toHaveTextContent('答對了')
  expect(screen.getByRole('list', { name: '構詞' })).toBeInTheDocument()
})

test('practice after a pasted article asks the learned and the kept words, not the ones still to come', async () => {
  const learned = { ...word, status: 'learning', known: false, dueInDays: 3 }
  const later = { ...word, id: 8, headword: 'replayable', status: 'new', known: false, dueInDays: null }
  const text = 'My pens are refillable. The tapes are replayable.'
  replies['GET /api/readings/9'] = [{ status: 200, body: { id: 9, title: 'News', translation: '', page: 0, extra: true, own: true, finished: true, paragraphs: [{ text, translation: '', focus: ['refillable', 'replayable'] }] } }]
  replies['GET /api/readings/9/words'] = [{ status: 200, body: { words: [learned, later] } }]
  const kept = (id: number, term: string, sentence: string) => ({ id, term, meaning: '自己寫的意思', sentence, focus: term, isWaiting: true })
  replies['GET /api/saved-words'] = [{ status: 200, body: { words: [kept(1, 'pens', 'My pens are refillable.'), kept(2, 'elsewhere', 'It is elsewhere.')] } }]
  open('/readings/9')
  expect(await screen.findByText('這篇有 1 個你學過的單字，虛線的還沒學到。')).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'replayable' })).toHaveClass('decoration-dashed')
  expect(screen.getByRole('button', { name: 'refillable' })).not.toHaveClass('decoration-dashed')
  await userEvent.click(screen.getByRole('link', { name: '練習這篇的單字' }))
  await userEvent.click(await screen.findByRole('button', { name: '看英文，想意思' }))
  expect(screen.getByText('還剩 2 個')).toBeInTheDocument()
  const asked = [screen.getByRole('heading', { level: 1 }).textContent]
  await userEvent.keyboard(' 2')
  asked.push(screen.getByRole('heading', { level: 1 }).textContent)
  expect(asked.toSorted()).toEqual(['pens', 'refillable'])
})

test('a plain word in a pasted article can be kept and practised', async () => {
  const article = { id: 9, title: 'News', translation: '', page: 0, extra: true, own: true, finished: false, paragraphs: [{ text: 'It was late. My pen is refillable.', translation: '', focus: ['refillable'] }] }
  replies['GET /api/readings/9'] = [{ status: 200, body: article }]
  replies['GET /api/readings/9/words'] = [{ status: 200, body: { words: [{ ...word, status: 'learning', known: false, dueInDays: 3 }] } }]
  replies['PUT /api/saved-words/pen'] = [{ status: 204 }]
  replies['PUT /api/saved-words/pen/remembered'] = [{ status: 204 }]
  const saved = { id: 1, term: 'pen', meaning: '筆', sentence: 'My pen is refillable.', focus: 'pen', isWaiting: true }
  replies['GET /api/saved-words'] = [{ status: 200, body: { words: [] } }, { status: 200, body: { words: [saved] } }]
  open('/readings/9')
  expect(await screen.findByText('這篇有 1 個你學過的單字。')).toBeInTheDocument()
  await userEvent.click(await screen.findByText('pen'))
  await userEvent.click(await screen.findByRole('button', { name: '收起來練' }))
  expect(screen.getByText(/收好了/)).toBeInTheDocument()
  await waitFor(() => expect(requests.find(({ key }) => key === 'PUT /api/saved-words/pen')?.body).toEqual({ meaning: '筆', sentence: 'My pen is refillable.', focus: 'pen' }))
  cleanup()
  replies['GET /api/learned'] = [{ status: 200, body: { today: '2026-03-10', days: [], lookalikes: [], oftenForgotten: [], recall: { reviewed: 0, remembered: 0 }, recallBefore: { reviewed: 0, remembered: 0 }, firmCount: 0, upcoming: [] } }]
  open('/learned')
  await userEvent.click(await screen.findByText('自己收的單字'))
  await userEvent.click(screen.getByRole('link', { name: '練習這 1 個' }))
  await userEvent.click(await screen.findByRole('button', { name: '看中文，想單字' }))
  await userEvent.keyboard(' ')
  expect(screen.getByText('在文章裡讀到的')).toBeInTheDocument()
  await userEvent.keyboard('2')
  expect(await screen.findByRole('heading', { name: '練習完了' })).toBeInTheDocument()
  await waitFor(() => expect(changesSent()).toContain('PUT /api/saved-words/pen/remembered'))
})

const pastDoubleTap = () => new Promise((resolve) => setTimeout(resolve, 450))

const quizStory = {
  id: 3,
  title: 'A Blue Pen',
  translation: '藍色的筆',
  page: 1,
  extra: true,
  own: false,
  finished: false,
  paragraphs: [
    { text: 'My pen is blue.', translation: '我的筆是藍色的。', focus: [] },
    { text: 'It fell under the desk.', translation: '它掉到書桌下。', focus: [] },
  ],
  questions: [
    { question: 'What color is the pen?', answer: 'Blue', distractors: ['Red', 'Green', 'Black'], paragraph: 1, explanation: '第一段說筆是藍色的。' },
    { question: 'Where did it fall?', answer: 'Under the desk', distractors: ['On the bed', 'In a box', 'By the door'], paragraph: 2, explanation: '第二段說掉到書桌下。' },
  ],
}

test('the questions about a story can be answered, left for the text and continued', async () => {
  replies['GET /api/readings/3'] = [{ status: 200, body: quizStory }]
  replies['PUT /api/readings/3/finished'] = [{ status: 204 }]
  open('/readings/3')
  expect(await screen.findByRole('button', { name: '讀完了' })).toBeInTheDocument()
  await userEvent.click(screen.getByRole('link', { name: '做 2 題閱讀測驗' }))
  expect(screen.getByRole('heading', { name: 'What color is the pen?' })).toHaveFocus()
  await userEvent.click(screen.getByRole('button', { name: 'Red' }))
  expect(screen.queryByRole('status')).not.toBeInTheDocument()
  expect(answersCounted()).toBe(0)
  await pastDoubleTap()
  await userEvent.click(screen.getByRole('button', { name: 'Red' }))
  expect(screen.getByRole('status')).toHaveTextContent('答錯了')
  expect(screen.getByRole('status')).toHaveFocus()
  expect(screen.getByLabelText('正確答案').closest('li')).toHaveTextContent('Blue')
  expect(screen.getByLabelText('你選的').closest('li')).toHaveTextContent('Red')
  expect(screen.getByText('第一段說筆是藍色的。')).toBeInTheDocument()
  expect(screen.queryByText('My pen is blue.')).not.toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: '看原文這一段' }))
  expect(screen.getByText('My pen is blue.')).toBeInTheDocument()
  await waitFor(() => expect(answersCounted()).toBe(1))
  await pastDoubleTap()
  await userEvent.click(screen.getByRole('button', { name: '下一題' }))
  await userEvent.click(screen.getByRole('link', { name: '回去看短文' }))
  await userEvent.click(await screen.findByRole('link', { name: '接著做閱讀測驗，還剩 1 題' }))
  expect(screen.getByRole('heading', { name: 'Where did it fall?' })).toBeInTheDocument()
  await pastDoubleTap()
  await userEvent.click(screen.getByRole('button', { name: 'Under the desk' }))
  expect(screen.getByRole('status')).toHaveTextContent('答對了')
  await pastDoubleTap()
  await userEvent.click(screen.getByRole('button', { name: '看結果' }))
  expect(screen.getByRole('heading', { name: '2 題答對 1 題' })).toBeInTheDocument()
  expect(screen.getAllByRole('listitem')).toHaveLength(1)
  expect(screen.getByRole('listitem')).toHaveTextContent('What color is the pen?正確答案：Blue')
  await waitFor(() => expect(answersCounted()).toBe(2))
  expect(changesSent()).toEqual(['PUT /api/readings/3/finished'])
  await userEvent.click(screen.getByRole('link', { name: '回到短文' }))
  await userEvent.click(await screen.findByRole('link', { name: '看閱讀測驗的結果' }))
  await pastDoubleTap()
  await userEvent.click(screen.getByRole('button', { name: '再做一次' }))
  expect(screen.getByRole('heading', { name: 'What color is the pen?' })).toBeInTheDocument()
  expect(screen.getByText('還剩 2 題')).toBeInTheDocument()
})

test('questions can be answered from the keyboard and a slip can be undone', async () => {
  replies['GET /api/readings/3'] = [{ status: 200, body: quizStory }]
  replies['PUT /api/readings/3/finished'] = [{ status: 204 }]
  open('/readings/3/questions')
  const pick = async (name: string) => userEvent.keyboard(String(screen.getAllByRole('listitem').findIndex((item) => item.textContent === name) + 1))
  await screen.findByRole('heading', { name: 'What color is the pen?' })
  await pick('Green')
  expect(screen.getByRole('status')).toHaveTextContent('答錯了')
  await userEvent.click(screen.getByRole('button', { name: '復原上一次評分' }))
  await pick('Blue')
  expect(screen.getByRole('status')).toHaveTextContent('答對了')
  await userEvent.keyboard(' ')
  await pick('Under the desk')
  await userEvent.keyboard(' ')
  expect(screen.getByRole('heading', { name: '2 題都答對了' })).toBeInTheDocument()
  await waitFor(() => expect(answersCounted()).toBe(2))
})

test('a text without questions offers none', async () => {
  replies['GET /api/readings/3'] = [{ status: 200, body: { ...quizStory, questions: [] } }]
  open('/readings/3')
  expect(await screen.findByRole('button', { name: '讀完了' })).toBeInTheDocument()
  expect(screen.queryByRole('link', { name: /測驗/ })).not.toBeInTheDocument()
  cleanup()
  open('/readings/3/questions')
  expect(await screen.findByText('這篇沒有閱讀測驗。')).toBeInTheDocument()
})

const clozeEntries = [
  ['bakery', '麵包店', 'The bakery opened late.'],
  ['ladder', '梯子', 'Tom needed a ladder.'],
  ['lantern', '燈籠', 'He lit a lantern.'],
  ['pillow', '枕頭', 'His pillow was cold.'],
  ['harvest', '收成', 'He dreamed of the harvest.'],
]
const clozeWords = clozeEntries.map(([headword, meaning], index) => ({ ...word, id: 30 + index, headword, senses: [{ partOfSpeech: '名', meaning }], status: 'learning', known: false, dueInDays: 3 }))
const clozeExtras = ['raft 木筏', 'velvet 天鵝絨'].map((entry, index) => ({ ...clozeWords[0], id: 40 + index, headword: entry.split(' ')[0], senses: [{ partOfSpeech: '名', meaning: entry.split(' ')[1] }] }))
const clozeStory = { ...quizStory, questions: [], paragraphs: clozeEntries.map(([headword, , text]) => ({ text, translation: `${headword} 這段的中文`, focus: [headword] })) }

function offerCloze() {
  replies['GET /api/readings/3'] = [{ status: 200, body: clozeStory }]
  replies['PUT /api/readings/3/finished'] = [{ status: 204 }]
  replies['GET /api/readings/3/words'] = [{ status: 200, body: { words: clozeWords } }]
  replies['GET /api/offline-copy'] = [{ status: 200, body: { words: [...clozeWords, ...clozeExtras], readings: [] } }]
}

async function fillBlank(number: number, form: string) {
  await userEvent.click(screen.getByRole('button', { name: new RegExp(`^第 ${number} 格，`) }))
  await pastDoubleTap()
  await userEvent.click(screen.getByRole('button', { name: new RegExp(`^${form}`) }))
}

test('the blanks of a story are filled from a word bank, left, checked once and done again', async () => {
  offerCloze()
  open('/readings/3')
  await userEvent.click(await screen.findByRole('link', { name: '做文意選填' }))
  expect(await screen.findByRole('heading', { name: '文意選填' })).toHaveFocus()
  expect(screen.queryByText('bakery')).not.toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: '第 1 格，還沒填' }))
  expect(screen.getByRole('heading', { name: '第 1 格' })).toHaveFocus()
  expect(within(screen.getByRole('region', { name: '第 1 格' })).getAllByRole('listitem')).toHaveLength(7)
  await userEvent.click(screen.getByRole('button', { name: 'ladder' }))
  expect(screen.getByRole('button', { name: '第 1 格，還沒填' })).toBeInTheDocument()
  await pastDoubleTap()
  await userEvent.click(screen.getByRole('button', { name: 'ladder' }))
  expect(screen.getByRole('button', { name: '第 1 格，填了 ladder' })).toBeInTheDocument()
  expect(screen.getByRole('heading', { name: '第 2 格' })).toHaveFocus()
  await pastDoubleTap()
  await userEvent.click(screen.getByRole('button', { name: /^ladder/ }))
  expect(screen.getByRole('status')).toHaveTextContent('第 2 格填了 ladder。第 1 格空出來了。')
  expect(screen.getByRole('button', { name: '第 1 格，還沒填' })).toBeInTheDocument()
  await fillBlank(1, 'raft')
  await fillBlank(3, 'lantern')
  await fillBlank(4, 'pillow')
  await userEvent.keyboard('{Escape}')
  await userEvent.click(screen.getByRole('link', { name: /離開/ }))
  await userEvent.click(await screen.findByRole('link', { name: '接著做文意選填，還剩 1 格' }))
  await screen.findByRole('button', { name: '第 1 格，填了 raft' })
  await pastDoubleTap()
  await userEvent.click(screen.getByRole('button', { name: '對答案' }))
  expect(screen.getByText('還有 1 格沒填：第 5 格')).toBeInTheDocument()
  expect(answersCounted()).toBe(0)
  await pastDoubleTap()
  await userEvent.click(screen.getByRole('button', { name: '直接對答案' }))
  expect(screen.getByRole('heading', { name: '5 格答對 3 格' })).toHaveFocus()
  expect(screen.getAllByLabelText('答錯')).toHaveLength(2)
  expect(screen.getByText('raft')).toBeInTheDocument()
  expect(screen.getByText('（沒填）')).toBeInTheDocument()
  await userEvent.click(screen.getAllByRole('button', { name: '看翻譯' })[0])
  expect(screen.getByText('bakery 這段的中文')).toBeInTheDocument()
  await waitFor(() => expect(answersCounted()).toBe(5))
  expect(changesSent()).toEqual(['PUT /api/readings/3/finished'])
  await userEvent.click(screen.getByRole('link', { name: '回到短文' }))
  await userEvent.click(await screen.findByRole('link', { name: '看文意選填的結果' }))
  expect(await screen.findByRole('heading', { name: '5 格答對 3 格' })).toBeInTheDocument()
  expect(answersCounted()).toBe(5)
  await pastDoubleTap()
  await userEvent.click(screen.getByRole('button', { name: '再做一次' }))
  expect(screen.getAllByRole('button', { name: /還沒填$/ })).toHaveLength(5)
}, 15_000)

test('the word bank is not offered for own articles or when too few words are learned', async () => {
  offerCloze()
  replies['GET /api/readings/3/words'] = [{ status: 200, body: { words: clozeWords.map((item, index) => (index === 0 ? { ...item, status: 'new' } : item)) } }]
  open('/readings/3')
  await screen.findByRole('button', { name: '讀完了' })
  await waitFor(() => expect(requests.map(({ key }) => key)).toContain('GET /api/readings/3/words'))
  expect(screen.queryByRole('link', { name: /文意選填/ })).not.toBeInTheDocument()
  expect(screen.queryByText(/你學過的單字/)).not.toBeInTheDocument()
  cleanup()
  open('/readings/3/cloze')
  expect(await screen.findByText(/還湊不出 5 格/)).toBeInTheDocument()
  cleanup()
  offerCloze()
  replies['GET /api/readings/3'] = [{ status: 200, body: { ...clozeStory, own: true } }]
  open('/readings/3')
  expect(await screen.findByText('這篇有 5 個你學過的單字。')).toBeInTheDocument()
  expect(screen.queryByRole('link', { name: /文意選填/ })).not.toBeInTheDocument()
})

test('the book explains how all of its words are learned', async () => {
  replies['GET /api/sections'] = [{ status: 200, body: { sections: [{ id: 1, part: 1, group: '表示「再」的字首', affix: 're-', variants: [], meaning: 'again', wordCount: 1898, learnedCount: 0, firmCount: 0 }] } }]
  replies['GET /api/related-terms'] = [{ status: 200, body: { ...noRelatedTerms, size: { headwords: 1704, derivatives: 876, synonyms: 601 }, remembered: 5 } }]
  open('/book')
  await userEvent.click(await screen.findByText('書裡的 3,181 個字怎麼學'))
  expect(screen.getByText('主要單字 1,704 個')).toBeInTheDocument()
  expect(screen.getByText(/進度算 1,898 個/)).toBeInTheDocument()
  expect(screen.getByText(/已經記得 5 個/)).toBeInTheDocument()
})

test('practice continues where it stopped', async () => {
  const other = { ...word, id: 8, headword: 'reusable' }
  replies['GET /api/learned'] = [
    {
      status: 200,
      body: { today: '2026-03-10', days: [{ date: '2026-03-09', words: [word, other].map((item) => ({ ...item, status: 'learning', known: false, dueInDays: 7 })) }], lookalikes: [], oftenForgotten: [] },
    },
  ]
  open('/practice/2026-03-09')
  await userEvent.click(await screen.findByRole('button', { name: '看英文，想意思' }))
  await userEvent.keyboard(' 2')
  expect(screen.getByText('還剩 1 個')).toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: '復原上一次評分' }))
  expect(screen.getByText('還剩 2 個')).toBeInTheDocument()
  await userEvent.keyboard('2')
  expect(screen.getByText('還剩 1 個')).toBeInTheDocument()
  const remaining = screen.getByRole('heading', { level: 1 }).textContent
  cleanup()
  open('/practice/2026-03-09')
  expect(await screen.findByRole('heading', { name: remaining! })).toBeInTheDocument()
  expect(screen.getByText('還剩 1 個')).toBeInTheDocument()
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

test('listening practice hides the word until the answer is shown', async () => {
  const heard = { ...word, audio: { start: 0, end: 1 }, status: 'learning', known: false, dueInDays: 7 }
  replies['GET /api/learned'] = [
    { status: 200, body: { today: '2026-03-10', days: [{ date: '2026-03-09', words: [heard] }], lookalikes: [], oftenForgotten: [] } },
  ]
  replies['GET /api/audio/1'] = [{ status: 404 }]
  open('/practice/2026-03-09')
  await userEvent.click(await screen.findByRole('button', { name: '聽發音，想單字' }))
  expect(screen.getByRole('button', { name: '再聽一次' })).toBeInTheDocument()
  expect(document.body).not.toHaveTextContent('refillable')
  await userEvent.keyboard(' ')
  expect(screen.getByRole('heading', { name: 'refillable' })).toBeInTheDocument()
})

test('the calendar tells what was learned on a day', async () => {
  const days = [
    { date: '2026-02-27', learned: 4, reviewed: 0 },
    { date: '2026-03-08', learned: 0, reviewed: 0, practiced: 34, read: 1 },
    { date: '2026-03-09', learned: 10, reviewed: 18 },
  ]
  replies['GET /api/history'] = [{ status: 200, body: { today: '2026-03-10', days } }]
  replies['GET /api/learned'] = [
    {
      status: 200,
      body: { today: '2026-03-10', days: [], lookalikes: [], oftenForgotten: [], sectionsLately: [{ id: 3, affix: 're-', count: 6 }], forgottenLately: [{ ...word, status: 'learning', known: false, dueInDays: 7, times: 1 }] },
    },
  ]
  open('/')
  await userEvent.click(await screen.findByRole('link', { name: '看每個月的紀錄' }))
  expect(await screen.findByRole('heading', { name: '2026 年 3 月' })).toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: '9 日，學了 10 個新單字，複習 18 個' }))
  expect(screen.getByRole('status')).toHaveTextContent('昨天學了 10 個新單字，複習 18 個。')
  await userEvent.click(screen.getByRole('button', { name: '8 日，練習 34 題，讀完 1 篇短文' }))
  expect(screen.getByRole('button', { name: '下個月' })).toBeDisabled()
  await userEvent.click(screen.getByRole('button', { name: '上個月' }))
  expect(screen.getByRole('status')).toHaveTextContent('這個月來了 1 天，學了 4 個新單字。')
  expect(screen.getByRole('button', { name: '上個月' })).toBeDisabled()
  expect(screen.getByRole('link', { name: /re-.*新學 6 個/ })).toHaveAttribute('href', '/book/3')
  await userEvent.click(screen.getByRole('link', { name: '練習這 1 個' }))
  expect(await screen.findByRole('link', { name: '離開，進度已保留' })).toHaveAttribute('href', '/calendar')
})

test('a phone is told how to keep the site on its home screen until that is turned down', async () => {
  vi.stubGlobal('matchMedia', (query: string) => ({ matches: query === '(pointer: coarse)', addEventListener: vi.fn(), removeEventListener: vi.fn() }))
  open('/')
  expect(await screen.findByRole('heading', { name: '放到手機主畫面，每天點一下就開' })).toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: '不用了，收起來' }))
  expect(screen.queryByRole('heading', { name: '放到手機主畫面，每天點一下就開' })).not.toBeInTheDocument()
  expect(screen.getByText('怎麼放到手機主畫面')).toBeInTheDocument()
})

test('words that are often forgotten can be practised once the day is done', async () => {
  replies['GET /api/summary'] = [{ status: 200, body: { ...summary, reviewsDue: 0, reviewsInRound: 0, reviewedToday: 4, forgottenCount: 6 } }]
  replies['GET /api/related-terms'] = [{ status: 200, body: { size: { headwords: 1704, derivatives: 876, synonyms: 601 }, remembered: 0, waiting: 1, terms: ['refillability'], words: [{ ...word, related: [{ kind: 'derivative', term: 'refillability', partOfSpeech: '名', meaning: '可補充性' }], status: 'learning', known: false, dueInDays: 7 }] } }]
  open('/')
  expect(await screen.findByRole('link', { name: '練常忘的 6 個' })).toHaveAttribute('href', '/practice/forgotten')
  await userEvent.click(screen.getByRole('button', { name: '換一個' }))
  expect(screen.queryByRole('link', { name: '練常忘的 6 個' })).not.toBeInTheDocument()
  await userEvent.click(screen.getByRole('link', { name: '練這 1 個' }))
})

test('finishing the whole book is told on the start page', async () => {
  replies['GET /api/summary'] = [{ status: 200, body: { ...summary, learnedCount: 20, notIntroduced: 0 } }]
  open('/')
  expect(await screen.findByRole('heading', { name: '整本書學完了' })).toBeInTheDocument()
  expect(screen.getByText('從 2026 年 1 月 5 日開始，來學了 40 天，20 個單字都學過了，其中 12 個已經記牢，預計隔三個星期還想得起來。')).toBeInTheDocument()
})

test('a word can be recalled from the meanings of its parts', async () => {
  const learned = { ...word, status: 'learning', known: false, dueInDays: 7, parts: [{ form: 're', meaning: 'again', translation: '再', kind: 'prefix' }] }
  replies['GET /api/learned'] = [
    { status: 200, body: { today: '2026-03-10', days: [{ date: '2026-03-09', words: [learned] }], oftenForgotten: [] } },
  ]
  open('/practice/2026-03-09')
  await userEvent.click(await screen.findByRole('button', { name: '看中文和構詞，想單字' }))
  expect(screen.getByRole('list', { name: '構詞的意思' })).toHaveTextContent('again再')
  expect(document.body).not.toHaveTextContent('refillable')
  await userEvent.keyboard(' ')
  expect(screen.getByRole('heading', { name: 'refillable' })).toBeInTheDocument()
})

test('a word can be recalled from a sentence that is not in the book', async () => {
  const newSentence = { text: 'My bottle is refillable.', translation: '我的瓶子可以再裝。', focus: ['refillable'] }
  const learned = { ...word, status: 'learning', known: false, dueInDays: 7, newSentence }
  replies['GET /api/learned'] = [
    { status: 200, body: { today: '2026-03-10', days: [{ date: '2026-03-09', words: [learned] }], oftenForgotten: [] } },
  ]
  open('/practice/2026-03-09')
  await userEvent.click(await screen.findByRole('button', { name: '看沒讀過的句子，想單字' }))
  expect(screen.getByText('我的瓶子可以再裝。')).toBeInTheDocument()
  expect(document.body).not.toHaveTextContent('refillable')
  await userEvent.keyboard(' ')
  expect(document.body).toHaveTextContent('My bottle is refillable.')
})

const wordPattern = { phrase: 'refillable at', meaning: '可以在……補充', text: 'The bottle is refillable at the station.', translation: '這個瓶子可以在車站補充。', focus: ['at'], wrong: ['into', 'among', 'over'] }

async function openPrepositionPractice() {
  const learned = { ...word, status: 'learning', known: false, dueInDays: 7 }
  const words = [{ ...learned, pattern: wordPattern }, { ...learned, id: 8, headword: 'lamp', pattern: null }, { ...learned, id: 9, headword: 'river' }]
  replies['GET /api/learned'] = [{ status: 200, body: { today: '2026-03-10', days: [{ date: '2026-03-09', words }], oftenForgotten: [] } }]
  open('/practice/2026-03-09')
  return screen.findByRole('button', { name: '四個選一個，選介系詞' })
}

test('the preposition after a word is picked out of four', async () => {
  await userEvent.click(await openPrepositionPractice())
  expect(screen.getByRole('heading', { name: '空格裡是哪一個介系詞？' })).toHaveFocus()
  expect(screen.getByText('還剩 1 個')).toBeInTheDocument()
  expect(document.body).not.toHaveTextContent('refillable at')
  expect(document.body).not.toHaveTextContent(wordPattern.meaning)
  expect(document.body).not.toHaveTextContent(wordPattern.translation)
  await pastDoubleTap()
  await userEvent.click(screen.getByRole('button', { name: 'among' }))
  expect(screen.getByRole('status')).toHaveTextContent('答錯了')
  expect(screen.getByLabelText('正確答案').parentElement).toHaveTextContent('at')
  expect(screen.getByText('refillable at')).toBeInTheDocument()
  expect(screen.getByText(wordPattern.meaning)).toBeInTheDocument()
  expect(screen.getByText(wordPattern.translation)).toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: /復原/ }))
  expect(screen.queryByRole('status')).not.toBeInTheDocument()
  await userEvent.keyboard(String(screen.getAllByRole('listitem').findIndex(({ textContent }) => textContent === 'over') + 1))
  expect(screen.getByRole('status')).toHaveTextContent('答錯了')
  await userEvent.keyboard(' ')
  await pastDoubleTap()
  await userEvent.click(screen.getByRole('button', { name: 'at' }))
  expect(screen.getByRole('status')).toHaveTextContent('答對了')
  await pastDoubleTap()
  await userEvent.click(screen.getByRole('button', { name: '下一個' }))
  expect(await screen.findByRole('heading', { name: '練習完了' })).toBeInTheDocument()
  expect(screen.getByText(/1 個裡，一次就記得 0 個/)).toBeInTheDocument()
})

test('a double tap neither answers nor skips a preposition question', async () => {
  await userEvent.click(await openPrepositionPractice())
  await userEvent.click(screen.getByRole('button', { name: 'at' }))
  expect(screen.queryByRole('status')).not.toBeInTheDocument()
  await pastDoubleTap()
  await userEvent.click(screen.getByRole('button', { name: 'at' }))
  await userEvent.click(screen.getByRole('button', { name: '下一個' }))
  expect(screen.getByRole('status')).toHaveTextContent('答對了')
})

test('the right form of a word is picked out of four', async () => {
  const wordForm = {
    text: 'They refilled the jug quickly.',
    translation: '他們很快就把水壺裝滿。',
    focus: ['quickly'],
    forms: [['quickly', '副', '很快地'], ['quick', '形', '快的'], ['quickness', '名', '敏捷'], ['quicken', '動', '加快']].map(([term, partOfSpeech, meaning]) => ({ term, partOfSpeech, meaning })),
  }
  const learned = { ...word, status: 'learning', known: false, dueInDays: 7 }
  const words = [{ ...learned, wordForm }, { ...learned, id: 8, headword: 'lamp' }]
  replies['GET /api/learned'] = [{ status: 200, body: { today: '2026-03-10', days: [{ date: '2026-03-09', words }], oftenForgotten: [] } }]
  open('/practice/2026-03-09')
  await userEvent.click(await screen.findByRole('button', { name: '四個選一個，選詞性' }))
  expect(screen.getByRole('heading', { name: '空格裡要用哪一個詞性？' })).toHaveFocus()
  expect(screen.getByText('還剩 1 個')).toBeInTheDocument()
  expect(document.body).not.toHaveTextContent('副詞')
  await pastDoubleTap()
  await userEvent.click(screen.getByRole('button', { name: 'quickly' }))
  expect(screen.getByRole('status')).toHaveTextContent('答對了')
  expect(document.body).toHaveTextContent('副詞')
  expect(document.body).toHaveTextContent('形容詞')
  expect(screen.getByText(wordForm.translation)).toBeInTheDocument()
})

test('words without a pattern come back when the kind of practice changes', async () => {
  await userEvent.click(await openPrepositionPractice())
  await userEvent.click(screen.getByRole('button', { name: '換練法' }))
  await userEvent.click(screen.getByRole('button', { name: '看英文，想意思' }))
  expect(screen.getByText('還剩 3 個')).toBeInTheDocument()
})

test('the preposition practice is not offered without patterns', async () => {
  const learned = { ...word, status: 'learning', known: false, dueInDays: 7 }
  replies['GET /api/learned'] = [{ status: 200, body: { today: '2026-03-10', days: [{ date: '2026-03-09', words: [learned] }], oftenForgotten: [] } }]
  open('/practice/2026-03-09')
  await screen.findByRole('button', { name: '看英文，想意思' })
  expect(screen.queryByRole('button', { name: '四個選一個，選介系詞' })).not.toBeInTheDocument()
})

test('the usual pattern of a word shows only after its answer', async () => {
  replies['GET /api/queue'][0].body = { items: [{ mode: 'review', word: { ...word, pattern: wordPattern }, section, next: { recalled: 3, easy: 9 } }], learnedToday: 0, recalledToday: 0, spare: [], knownToday: 0 }
  open('/study')
  await screen.findByRole('heading', { name: 'refillable' })
  expect(screen.queryByText('常用搭配')).not.toBeInTheDocument()
  await userEvent.keyboard(' ')
  expect(screen.getByText('常用搭配').parentElement).toHaveTextContent('常用搭配refillable at可以在……補充')
})

const nearSynonym = {
  difference: '東西用完可以再裝新的',
  text: 'Please bring your refillable bottle.',
  translation: '請帶可以補充的瓶子。',
  focus: ['refillable'],
  others: [{ headword: 'reusable', meaning: '可重複使用的', difference: '同一個東西可以一用再用' }],
}

async function openNearSynonymPractice() {
  const learned = { ...word, nearSynonym, status: 'learning', known: false, dueInDays: 7 }
  replies['GET /api/learned'] = [{ status: 200, body: { today: '2026-03-10', days: [{ date: '2026-03-09', words: [learned] }], oftenForgotten: [], lookalikes: [], nearSynonyms: [learned], recall: { reviewed: 0, remembered: 0 }, recallBefore: { reviewed: 0, remembered: 0 }, firmCount: 0, upcoming: [] } }]
  open('/learned')
  await userEvent.click((await screen.findAllByRole('heading', { name: '意思相近的' }))[0])
  expect(screen.getByText('和 reusable 相近')).toBeInTheDocument()
  await userEvent.click(screen.getAllByRole('link', { name: '練習這 1 個' })[0])
  return screen.findByRole('heading', { name: '意思相近，哪一個才對？' })
}

test('the right one of two near synonyms is picked for a sentence', async () => {
  expect(await openNearSynonymPractice()).toHaveFocus()
  expect(screen.queryByRole('button', { name: '換練法' })).not.toBeInTheDocument()
  expect(document.body).not.toHaveTextContent(nearSynonym.difference)
  expect(document.body).not.toHaveTextContent(nearSynonym.translation)
  await userEvent.click(screen.getByRole('button', { name: 'reusable' }))
  expect(screen.queryByRole('status')).not.toBeInTheDocument()
  await userEvent.keyboard(String(screen.getAllByRole('listitem').findIndex(({ textContent }) => textContent === 'reusable') + 1))
  expect(screen.getByRole('status')).toHaveTextContent('答錯了')
  expect(screen.getByLabelText('正確答案').parentElement).toHaveTextContent(`refillable${nearSynonym.difference}`)
  expect(screen.getByLabelText('你選的').parentElement).toHaveTextContent(`reusable${nearSynonym.others[0].difference}`)
  expect(screen.getByText(nearSynonym.translation)).toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: /復原/ }))
  expect(document.body).not.toHaveTextContent(nearSynonym.difference)
  await pastDoubleTap()
  await userEvent.click(screen.getByRole('button', { name: 'refillable' }))
  expect(screen.getByRole('status')).toHaveTextContent('答對了')
  await userEvent.keyboard(' ')
  expect(await screen.findByRole('heading', { name: '練習完了' })).toBeInTheDocument()
})

test('a started practice of near synonyms is offered again today and goes on where it stopped', async () => {
  await openNearSynonymPractice()
  await pastDoubleTap()
  await userEvent.click(screen.getByRole('button', { name: 'reusable' }))
  await userEvent.keyboard(' ')
  cleanup()
  replies['GET /api/summary'] = [{ status: 200, body: { ...summary, reviewsDue: 0, reviewsInRound: 0, reviewedToday: 1 } }]
  open('/')
  expect(await screen.findByRole('link', { name: /意思相近的.*還剩 1 個/ })).toHaveAttribute('href', '/practice/near-synonyms')
  cleanup()
  open('/practice/near-synonyms')
  expect(await screen.findByRole('heading', { name: '意思相近，哪一個才對？' })).toBeInTheDocument()
})

test('near synonyms are left out when an older copy does not have them', async () => {
  const learned = { ...word, status: 'learning', known: false, dueInDays: 7 }
  replies['GET /api/learned'] = [{ status: 200, body: { today: '2026-03-10', days: [{ date: '2026-03-09', words: [learned] }], oftenForgotten: [], lookalikes: [], recall: { reviewed: 0, remembered: 0 }, recallBefore: { reviewed: 0, remembered: 0 }, firmCount: 0, upcoming: [] } }]
  open('/learned')
  expect(await screen.findByRole('heading', { name: '昨天' })).toBeInTheDocument()
  expect(screen.queryByRole('heading', { name: '意思相近的' })).not.toBeInTheDocument()
  cleanup()
  open('/practice/near-synonyms')
  expect(await screen.findByRole('heading', { name: '沒有可以練習的單字' })).toBeInTheDocument()
})

test('how near synonyms differ shows only after the answer', async () => {
  replies['GET /api/queue'][0].body = { items: [{ mode: 'review', word: { ...word, nearSynonym }, section, next: { recalled: 3, easy: 9 } }], learnedToday: 0, recalledToday: 0, spare: [], knownToday: 0 }
  open('/study')
  await screen.findByRole('heading', { name: 'refillable' })
  expect(screen.queryByText('意思相近的')).not.toBeInTheDocument()
  expect(document.body).not.toHaveTextContent('reusable')
  await userEvent.keyboard(' ')
  const members = within(screen.getByRole('heading', { name: '意思相近的' }).parentElement!).getAllByRole('listitem')
  expect(members.map(({ textContent }) => textContent)).toEqual([`refillable${nearSynonym.difference}`, `reusable可重複使用的${nearSynonym.others[0].difference}`])
})

test('a note that was not saved explicitly is kept when the word is rated', async () => {
  replies['PUT /api/words/7/note'] = [{ status: 204 }]
  replies['PUT /api/words/7/reviews'] = [reviewed]
  replies['DELETE /api/words/7/reviews'] = [{ status: 204 }]
  open('/study')
  await screen.findByRole('heading', { name: 'refillable' })
  await userEvent.keyboard(' ')
  await userEvent.click(screen.getByRole('button', { name: '寫自己的記法' }))
  await userEvent.type(screen.getByRole('textbox', { name: '我的記法' }), '墨水喝飽')
  await new Promise((resolve) => setTimeout(resolve, 450))
  await userEvent.click(screen.getByRole('button', { name: /想起來了/ }))
  await userEvent.click(await screen.findByRole('button', { name: '復原上一次評分' }))
  expect(await screen.findByText('墨水喝飽')).toBeInTheDocument()
  expect(requests.find(({ key }) => key === 'PUT /api/words/7/note')?.body).toEqual({ text: '墨水喝飽' })
})

test('an article that was not saved is still there after leaving the page', async () => {
  open('/articles/new')
  await userEvent.type(await screen.findByLabelText('內文'), 'The clock tower stopped.')
  cleanup()
  open('/articles/new')
  expect(await screen.findByLabelText('內文')).toHaveValue('The clock tower stopped.')
  await userEvent.click(screen.getByRole('button', { name: '全部清掉' }))
  expect(screen.getByLabelText('內文')).toHaveValue('')
  expect(localStorage.getItem('article-draft')).toBeNull()
})

test('a rating can still be undone after leaving the round', async () => {
  replies['PUT /api/words/7/reviews'] = [reviewed]
  replies['DELETE /api/words/7/reviews'] = [{ status: 204 }]
  open('/study')
  await screen.findByRole('heading', { name: 'refillable' })
  await userEvent.keyboard(' 3')
  expect(await screen.findByText('今天想起 1 個單字。')).toBeInTheDocument()
  cleanup()
  replies['GET /api/queue'] = [{ status: 200, body: { items: [], learnedToday: 0, recalledToday: 1, spare: [], knownToday: 0 } }]
  open('/study')
  await userEvent.click(await screen.findByRole('button', { name: '復原上一次評分' }))
  expect(await screen.findByText('可重新裝填的')).toBeInTheDocument()
  expect(requests.some(({ key }) => key.startsWith('DELETE'))).toBe(true)
})

test('a rating from an earlier day is not offered for undoing', async () => {
  replies['PUT /api/words/7/reviews'] = [reviewed]
  open('/study')
  await screen.findByRole('heading', { name: 'refillable' })
  await userEvent.keyboard(' 3')
  expect(await screen.findByText('今天想起 1 個單字。')).toBeInTheDocument()
  cleanup()
  for (const key of ['undo-steps', 'study-round']) {
    localStorage.setItem(key, JSON.stringify({ ...JSON.parse(localStorage.getItem(key)!), day: '2026-03-09' }))
  }
  open('/study')
  expect(await screen.findByRole('heading', { name: 'refillable' })).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: '復原上一次評分' })).not.toBeInTheDocument()
})

test('the previous new word can be seen again', async () => {
  const second = { ...word, id: 8, headword: 'replay' }
  replies['GET /api/queue'] = [
    { status: 200, body: { items: [word, second].map((item) => ({ mode: 'learn', word: item, section, next: null })), learnedToday: 0, recalledToday: 0, spare: [], knownToday: 0 } },
  ]
  replies['PUT /api/words/7/card'] = [{ status: 204 }]
  open('/study')
  await screen.findByRole('heading', { name: 'refillable' })
  await userEvent.keyboard(' ')
  await screen.findByRole('heading', { name: 'replay' })
  await userEvent.click(screen.getByRole('button', { name: '回到上一個單字' }))
  expect(await screen.findByRole('heading', { name: 'refillable' })).toBeInTheDocument()
  expect(screen.getByRole('button', { name: '下一個' })).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: '回到上一個單字' })).not.toBeInTheDocument()
})

test('signing out other devices asks first', async () => {
  replies['DELETE /api/sessions/others'] = [{ status: 204 }]
  open('/')
  await userEvent.click(await screen.findByRole('button', { name: '登出其他裝置' }))
  expect(requests.some(({ key }) => key.startsWith('DELETE'))).toBe(false)
  await userEvent.click(screen.getByRole('button', { name: '確定登出其他裝置' }))
  expect(await screen.findByText('其他裝置都已登出。')).toBeInTheDocument()
})

test('learned words with sound can be stepped through on the listening page', async () => {
  const audible = { ...word, audio: { start: 0, end: 1 }, status: 'learning', known: false, dueInDays: 7 }
  const silent = { ...audible, id: 8, headword: 'refit', audio: null }
  const last = { ...audible, id: 9, headword: 'remake' }
  const days = [{ date: '2026-03-09', words: [audible, silent, last] }]
  replies['GET /api/learned'] = [{ status: 200, body: { today: '2026-03-10', days, lookalikes: [], oftenForgotten: [], forgottenLately: [], sectionsLately: [], recall: { reviewed: 0, remembered: 0 }, recallBefore: { reviewed: 0, remembered: 0 }, firmCount: 0, upcoming: [] } }]
  open('/learned')
  await userEvent.click(await screen.findByRole('link', { name: '連續播放' }))
  expect(await screen.findByRole('heading', { name: 'refillable' })).toBeInTheDocument()
  expect(screen.getByText('第 1 個，共 2 個')).toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: '下一個' }))
  expect(screen.getByRole('heading', { name: 'remake' })).toBeInTheDocument()
  expect(screen.getByRole('button', { name: '下一個' })).toBeDisabled()
  await userEvent.click(screen.getByRole('link', { name: '離開，進度已保留' }))
  await userEvent.click(await screen.findByRole('link', { name: '連續播放' }))
  expect(await screen.findByRole('heading', { name: 'remake' })).toBeInTheDocument()
})

test('all recently learned words can be played in one go', async () => {
  const audible = { ...word, audio: { start: 0, end: 1 }, status: 'learning', known: false, dueInDays: 7 }
  const days = [
    { date: '2026-03-09', words: [audible] },
    { date: '2026-03-08', words: [{ ...audible, id: 9, headword: 'remake' }] },
  ]
  replies['GET /api/learned'] = [{ status: 200, body: { today: '2026-03-10', days, lookalikes: [], oftenForgotten: [], forgottenLately: [], sectionsLately: [], recall: { reviewed: 0, remembered: 0 }, recallBefore: { reviewed: 0, remembered: 0 }, firmCount: 0, upcoming: [] } }]
  open('/learned')
  await userEvent.click(await screen.findByRole('link', { name: '連續播放最近學的 2 個' }))
  expect(await screen.findByText('第 1 個，共 2 個')).toBeInTheDocument()
})

test('the finish dates of other settings can be compared', async () => {
  replies['GET /api/summary'] = [{ status: 200, body: { ...summary, date: '2026-03-10', newPerDay: 10, reviewsPerRound: 40, notIntroduced: 300, daysToFinish: 40 } }]
  replies['GET /api/finish-options?daysPerWeek=7'] = [
    { status: 200, body: { newPerDay: [{ count: 5, days: 1095 }, { count: 10, days: 40 }, { count: 20, days: 35 }], reviewsPerRound: [{ count: 40, days: 40 }] } },
  ]
  replies['GET /api/finish-options?daysPerWeek=3'] = [{ status: 200, body: { newPerDay: [{ count: 10, days: 95 }], reviewsPerRound: [{ count: 40, days: 95 }] } }]
  open('/')
  await userEvent.click(await screen.findByText('比較不同個數多久學完'))
  expect(await screen.findByRole('row', { name: '5 個 三年以上 8 分鐘' })).toBeInTheDocument()
  expect(screen.getByRole('row', { name: /10 個 2026 年 4 月中旬/ })).toHaveAttribute('aria-current', 'true')
  expect(screen.getByText(/每天學更多新單字，學完的時間也差不多/)).toBeInTheDocument()
  await userEvent.selectOptions(screen.getByLabelText('我打算'), '一週來 3 天')
  expect(await screen.findByRole('row', { name: /10 個 2026 年 6 月中旬/ })).toBeInTheDocument()
})

test('a day to aim for shows how many words are learned before it', async () => {
  const body = { newPerDay: [{ count: 10, days: 40, learnedByTarget: 850 }, { count: 20, days: 20, learnedByTarget: 1898 }], reviewsPerRound: [{ count: 40, days: 40, learnedByTarget: 850 }] }
  replies['GET /api/summary'] = [{ status: 200, body: { ...summary, date: '2026-03-10', newPerDay: 10, reviewsPerRound: 40, notIntroduced: 300, daysToFinish: 40 } }]
  replies['GET /api/finish-options?daysPerWeek=7'] = [{ status: 200, body: { newPerDay: [{ count: 10, days: 40 }], reviewsPerRound: [{ count: 40, days: 40 }] } }]
  replies['GET /api/finish-options?daysPerWeek=7&target=2026-04-01'] = [{ status: 200, body }]
  open('/')
  await userEvent.click(await screen.findByText('比較不同個數多久學完'))
  fireEvent.change(await screen.findByLabelText('有考試或目標日期'), { target: { value: '2026-04-01' } })
  expect(await screen.findByRole('row', { name: /^20 個 整本學完/ })).toBeInTheDocument()
  expect(screen.getAllByRole('columnheader', { name: '4/1 前學過' })).toHaveLength(2)
  expect(screen.getAllByRole('row', { name: /約 850 個/ })).toHaveLength(2)
  expect(screen.getByText(/^照現在的個數，4\/1 前大約學過 850 個，還差 .*每天新單字改成 20 個就學得完整本。$/)).toBeInTheDocument()
  cleanup()
  open('/')
  await userEvent.click(await screen.findByText('比較不同個數多久學完'))
  expect(await screen.findByLabelText('有考試或目標日期')).toHaveValue('2026-04-01')
  await userEvent.click(screen.getByRole('button', { name: '清除' }))
  expect(await screen.findByRole('row', { name: /10 個 2026 年 4 月中旬/ })).toBeInTheDocument()
})

test('a reminder can skip the days without time', async () => {
  open('/')
  expect(await screen.findByRole('link', { name: '加進行事曆' })).toHaveAttribute('href', '/api/reminder.ics?time=08:00')
  await userEvent.click(screen.getByRole('checkbox', { name: '星期六' }))
  await userEvent.click(screen.getByRole('checkbox', { name: '星期日' }))
  expect(screen.getByRole('link', { name: '加進行事曆' })).toHaveAttribute('href', '/api/reminder.ics?time=08:00&days=MO,TU,WE,TH,FR')
  await userEvent.click(screen.getByRole('link', { name: '加進行事曆' }))
  expect(await screen.findByText(/每週一、二、三、四、五 08:00 手機會自己提醒/)).toBeInTheDocument()
})

test('another story can be suggested', async () => {
  const story = { id: 3, title: 'A Quiet Morning', translation: '安靜的早晨', page: 1, extra: true, own: false, finished: false }
  replies['GET /api/summary'] = [{ status: 200, body: { ...summary, learnedThroughPage: 8 } }]
  replies['GET /api/readings'] = [{ status: 200, body: { readings: [{ ...story, id: 4, title: 'A Long Walk' }, { ...story, page: 2 }] } }]
  open('/')
  expect(await screen.findByRole('link', { name: /A Quiet Morning/ })).toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: '換一篇' }))
  expect(screen.getByRole('link', { name: /A Long Walk/ })).toBeInTheDocument()
  expect(screen.queryByRole('link', { name: /A Quiet Morning/ })).not.toBeInTheDocument()
})

test('a word in the book can be marked as known and questioned again', async () => {
  const found = (standing: object) => ({ status: 200, body: { words: [{ ...word, affix: 're-', ...standing }], similar: false } })
  replies['GET /api/sections'] = [{ status: 200, body: { sections: [] } }]
  replies['GET /api/words?q=refill'] = [
    found({ status: 'new', known: false, dueInDays: null }),
    found({ status: 'learning', known: true, dueInDays: 16 }),
    found({ status: 'learning', known: false, dueInDays: 1 }),
  ]
  replies['PUT /api/words/7/known'] = [{ status: 204 }]
  replies['POST /api/reviews'] = [{ status: 204 }]
  open('/book')
  await userEvent.type(await screen.findByRole('searchbox', { name: '搜尋單字' }), 'refill')
  await userEvent.click(await screen.findByRole('button', { name: '早就會了，不用學', hidden: true }))
  expect(await screen.findByText('16 天後會再考你。')).toBeInTheDocument()
  expect(screen.getByText('早就會')).toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: '其實不會，明天考我', hidden: true }))
  expect(await screen.findByText('明天會考你這個單字。')).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: '其實不會，明天考我', hidden: true })).not.toBeInTheDocument()
  expect(requests.find(({ key }) => key === 'POST /api/reviews/tomorrow')?.body).toEqual({ wordIds: [7] })
})

test('a finished story leads to the next one and can be searched for', async () => {
  const story = { id: 3, title: 'A Quiet Morning', translation: '安靜的早晨', page: 1, extra: true, own: false, finished: false }
  const later = { ...story, id: 4, title: 'A Long Walk', translation: '長長的散步', page: 2 }
  replies['GET /api/summary'] = [{ status: 200, body: { ...summary, learnedThroughPage: 8 } }]
  replies['GET /api/readings'] = [{ status: 200, body: { readings: [{ ...story, finished: true }, later] } }]
  replies['GET /api/readings/3'] = [{ status: 200, body: { ...story, finished: true, paragraphs: [{ text: 'Quiet.', translation: '安靜。', focus: [] }] } }]
  replies['GET /api/sections'] = [{ status: 200, body: { sections: [] } }]
  replies[`GET /api/words?q=${encodeURIComponent('散步')}`] = [{ status: 200, body: { words: [], similar: false } }]
  open('/readings/3')
  expect(await screen.findByRole('link', { name: 'A Long Walk' })).toHaveAttribute('href', '/readings/4')
  cleanup()
  open('/book')
  await userEvent.type(await screen.findByRole('searchbox', { name: '搜尋單字' }), '散步')
  expect(await screen.findByRole('heading', { name: '短文' })).toBeInTheDocument()
  expect(screen.queryByText(/這本書裡找不到/)).not.toBeInTheDocument()
})

test('a review can show the word in a sentence', async () => {
  localStorage.setItem('review-with-sentences', 'on')
  const newSentence = { text: 'The refillable bottle is blue.', translation: '這個可以補充的瓶子是藍色的。', focus: ['refillable'] }
  replies['GET /api/queue'][0].body = { items: [{ mode: 'review', word: { ...word, newSentence }, section, next: { recalled: 3, easy: 9 } }], learnedToday: 0, recalledToday: 0, spare: [], knownToday: 0 }
  open('/study')
  expect(await screen.findByRole('heading', { name: 'refillable' })).toBeInTheDocument()
  expect(screen.getByText(/bottle is blue/)).toBeInTheDocument()
  expect(screen.queryByText(newSentence.translation)).not.toBeInTheDocument()
  await userEvent.keyboard(' ')
  expect(await screen.findByText(newSentence.translation)).toBeInTheDocument()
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

test('a word without a simple meaning says so instead of ignoring the tap', async () => {
  open('/study')
  await screen.findByRole('heading', { name: 'refillable' })
  await userEvent.keyboard(' ')
  await userEvent.click(await screen.findByText('This'))
  expect(screen.getByRole('region', { name: '查「This」' })).toHaveTextContent('這個字沒有收錄意思')
  expect(screen.getByRole('link', { name: '用 Google 翻譯' })).toHaveAttribute('href', expect.stringContaining('text=This'))
})

test('a finished day does not ask for more when opened offline', async () => {
  replies['GET /api/summary'] = [{ status: 200, body: { ...summary, reviewsDue: 18, reviewsInRound: 18, roundFinished: true, reviewedToday: 40 } }]
  open('/')
  await screen.findByRole('heading', { name: '今天的一輪做完了' })
  await vi.waitFor(() => expect(localStorage.getItem('study-round')).toContain('refillable'))
  cleanup()
  vi.stubGlobal('fetch', () => Promise.reject(new TypeError('offline')))
  open('/')
  expect(await screen.findByText(/現在連不上/)).toBeInTheDocument()
  expect(screen.getByRole('heading', { name: '今天的一輪做完了' })).toBeInTheDocument()
  expect(screen.queryByRole('heading', { name: /還是可以學/ })).not.toBeInTheDocument()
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
  open('/')
  await screen.findByRole('link', { name: '開始' })
  await vi.waitFor(() => expect([...stored.keys()]).toContain('/copies/offline-copy'))
  cleanup()
  vi.stubGlobal('fetch', () => Promise.reject(new TypeError('offline')))
  open('/readings/4')
  await userEvent.click(await screen.findByRole('button', { name: 'refillable' }))
  expect(await screen.findAllByText('可重新裝填的')).not.toHaveLength(0)
  cleanup()
  open('/readings/4/practice')
  expect(await screen.findByRole('button', { name: '看英文，想意思' })).toBeInTheDocument()
  cleanup()
  open('/readings/4/questions')
  expect(await screen.findByRole('heading', { name: 'What color is the pen?' })).toBeInTheDocument()
  cleanup()
  open('/readings/4/cloze')
  expect(await screen.findByText(/還湊不出 5 格/)).toBeInTheDocument()
  cleanup()
  open('/learned')
  expect(await screen.findByText('還沒有學過的單字。')).toBeInTheDocument()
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
  expect(await screen.findByText('20 題答對 12 題')).toBeInTheDocument()
  await press('開始')
  expect(screen.getByText('第 1 題，共 20 題')).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: '上一題' })).not.toBeInTheDocument()
  act(() => pickAnswer(true).click())
  act(() => pickAnswer(false).click())
  expect(screen.getAllByRole('radio', { checked: true })).toEqual([pickAnswer(false)])
  expect(document.body).not.toHaveTextContent(/答對|答錯/)
  await press('下一題')
  await press('下一題')
  const third = document.querySelector('main')!.textContent
  cleanup()
  open('/exam')
  await screen.findByText('第 3 題，共 20 題')
  expect(document.querySelector('main')!.textContent).toBe(third)
  for (let index = 2; index < 20; index += 1) {
    act(() => pickAnswer(true).click())
    await press('下一題')
  }
  expect(screen.getByRole('heading', { name: '還有 1 題沒答' })).toBeInTheDocument()
  await userEvent.click(screen.getByText('改已經答的題目'))
  await press('第 1 題')
  await press('下一題')
  expect(screen.getByText('第 2 題，共 20 題')).toBeInTheDocument()
  await press('回去交卷')
  await press('交卷')
  expect(screen.getByRole('heading', { name: '20 題答對 18 題' })).toBeInTheDocument()
  expect(screen.getByText('這題沒有作答')).toBeInTheDocument()
  expect(screen.getByText(/你選的是/)).toBeInTheDocument()
  expect(screen.getByRole('heading', { name: '答對的 18 個' })).toBeInTheDocument()
  await waitFor(() => expect(changesSent()).toHaveLength(1))
  expect(changesSent()[0]).toMatch(/^PUT \/api\/exam-results\/[0-9a-f-]{36}$/)
  expect(requests.find(({ key }) => key.startsWith('PUT'))?.body).toEqual({ correct: 18, total: 20 })
  await userEvent.click(screen.getByRole('button', { name: '明天複習這 2 個' }))
  expect(await screen.findByText('好，明天會先複習這幾個。')).toBeInTheDocument()
  expect(requests.find(({ key }) => key.startsWith('POST'))?.body).toEqual({ wordIds: missedWordIds(keptExam()) })
  await userEvent.click(screen.getByRole('link', { name: '練這 2 個' }))
  await userEvent.click(await screen.findByRole('button', { name: '看英文，想意思' }))
  expect(screen.getByText('還剩 2 個')).toBeInTheDocument()
})

test('a double tap does not answer the next exam question', async () => {
  replies['GET /api/offline-copy'] = [{ status: 200, body: { words: examWords, readings: [] } }]
  open('/exam')
  await userEvent.click(await screen.findByRole('button', { name: '開始' }))
  await userEvent.click(screen.getAllByText(/./, { selector: 'label span' })[0])
  await userEvent.click(screen.getByRole('button', { name: '下一題' }))
  expect(screen.getByText('第 1 題，共 20 題')).toBeInTheDocument()
  expect(screen.queryByRole('radio', { checked: true })).not.toBeInTheDocument()
})

test('an exam that cannot be sent still shows its result and is kept for later', async () => {
  replies['GET /api/offline-copy'] = [{ status: 200, body: { words: examWords, readings: [] } }]
  replies['PUT /api/exam-results'] = [{ status: 503, body: { detail: '暫時無法使用。' } }]
  open('/exam')
  await screen.findByRole('button', { name: '開始' })
  await press('開始')
  for (let index = 0; index < 20; index += 1) await press('下一題')
  await press('交卷')
  expect(screen.getByRole('heading', { name: '20 題答對 0 題' })).toBeInTheDocument()
  expect(screen.queryByText(/上次/)).not.toBeInTheDocument()
  expect(localStorage.getItem('unsaved-study')).toContain('/exam-results/')
})

test('an exam is not offered before twenty words are learned', async () => {
  replies['GET /api/offline-copy'] = [{ status: 200, body: { words: examWords.map((item, index) => ({ ...item, status: index < 19 ? 'learning' : 'new' })), readings: [] } }]
  open('/exam')
  expect(await screen.findByText('學過 20 個單字後就可以考，現在學過 19 個。')).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: '開始' })).not.toBeInTheDocument()
})

test('a finished day offers an exam only when the last one is a week ago', async () => {
  replies['GET /api/summary'] = [{ status: 200, body: { ...summary, reviewsInRound: 0, reviewsDue: 0, reviewedToday: 3, learnedCount: 20 } }]
  replies['GET /api/exam-results'] = [{ status: 200, body: { results: [{ id: 'before', date: '2026-03-03', correct: 12, total: 20 }] } }]
  open('/')
  expect(await screen.findByRole('link', { name: '小考 20 題' })).toHaveAttribute('href', '/exam')
  cleanup()
  replies['GET /api/exam-results'] = [{ status: 200, body: { results: [{ id: 'before', date: '2026-03-04', correct: 12, total: 20 }] } }]
  requests = []
  open('/')
  await screen.findByRole('heading', { name: '今天的份做完了' })
  await waitFor(() => expect(requests.map(({ key }) => key)).toContain('GET /api/exam-results'))
  await act(async () => {})
  expect(screen.queryByRole('link', { name: '小考 20 題' })).not.toBeInTheDocument()
})

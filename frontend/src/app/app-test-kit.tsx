import { cleanup, render } from '@testing-library/react'
import { afterEach, beforeAll, beforeEach, expect, vi, onTestFinished } from 'vitest'
import type { Section, Word } from '@/lib/book'
import type { Summary } from '@/lib/summary'
import { forgetKeptChoices } from '@/lib/use-kept-choice'
import { App } from './app'
import { loadLaterPages } from './load-later-pages'

type Reply = { status: number; body?: unknown }

export const section: Section = { id: 1, part: 1, group: '測試字首', affix: 're-', variants: [], meaning: 'again' }

export const word: Word = {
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

export const summary: Summary = {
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

export const noRelatedTerms = { size: { headwords: 1, derivatives: 0, synonyms: 0 }, remembered: 0, waiting: 0, terms: [], words: [] }

export const reviewed = { status: 200, body: { dueOn: '2026-03-13', next: { recalled: 3, easy: 9 } } }

export let replies: Record<string, Reply[]>

export let requests: { key: string; body: unknown; headers: Headers }[]

const practiceAnswers = /\/api\/(practice|use|reading)-answers\//

export function changesSent() {
  return requests.map(({ key }) => key).filter((key) => !key.startsWith('GET') && !practiceAnswers.test(key))
}

export function answersCounted() {
  const answers = new Set<string>()
  for (const { key } of requests.filter(({ key }) => !key.startsWith('GET') && practiceAnswers.test(key))) {
    const method = key.split(' ')[0]
    const id = key.split('/').at(-1)!
    if (method === 'PUT') answers.add(id)
    else expect(answers.delete(id)).toBe(true)
  }
  return answers.size
}

export function open(path: string) {
  window.history.replaceState(null, '', path)
  return render(<App />)
}

export const pastDoubleTap = () => new Promise((resolve) => setTimeout(resolve, 450))

export const quizStory = {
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

export function followAnimations(prefersReducedMotion: boolean) {
  const animate = vi.fn((_frames: unknown, options: KeyframeAnimationOptions) => options)
  vi.stubGlobal('matchMedia', (query: string) => ({ matches: prefersReducedMotion && query.includes('reduced-motion'), addEventListener: vi.fn(), removeEventListener: vi.fn() }))
  Object.assign(Element.prototype, { animate })
  onTestFinished(() => {
    Reflect.deleteProperty(Element.prototype, 'animate')
    vi.unstubAllGlobals()
  })
  return animate
}

export function onWideScreen() {
  vi.stubGlobal('matchMedia', (query: string) => ({ matches: query === '(width >= 64rem)', addEventListener: vi.fn(), removeEventListener: vi.fn() }))
  onTestFinished(() => void vi.unstubAllGlobals())
}

const noWords = [{ status: 200, body: { words: [] } }]

beforeAll(loadLaterPages)

beforeEach(() => {
  forgetKeptChoices()
  requests = []
  replies = {
    'GET /api/session': [{ status: 204 }],
    'PUT /api/practice-answers': [{ status: 204 }],
    'PUT /api/use-answers': [{ status: 204 }],
    'PUT /api/reading-answers': [{ status: 204 }],
    'DELETE /api/practice-answers': [{ status: 204 }],
    'GET /api/summary': [{ status: 200, body: summary }],
    'GET /api/sections': [{ status: 200, body: { sections: [] } }],
    'GET /api/readings': [{ status: 200, body: { readings: [] } }],
    'GET /api/imports': [{ status: 200, body: { glossCount: 1, importedAt: '2100-01-01T00:00:00Z' } }],
    'GET /api/glosses': [{ status: 200, body: { glosses: { pen: '筆' } } }],
    'GET /api/saved-words': [{ status: 200, body: { words: [] } }],
    'GET /api/kept-sentences': [{ status: 200, body: { sentences: [] } }],
    'PUT /api/kept-sentences': [{ status: 204 }],
    'DELETE /api/kept-sentences': [{ status: 204 }],
    'GET /api/exam-results': [{ status: 200, body: { results: [] } }],
    'GET /api/guides': [{ status: 200, body: { guides: [] } }],
    'GET /api/learned': [{ status: 200, body: { today: '2026-03-10', days: [], lookalikes: [], oftenForgotten: [], forgottenLately: [], sectionsLately: [], recall: { reviewed: 40, remembered: 34 }, recallBefore: { reviewed: 0, remembered: 0 }, firmCount: 0, upcoming: [] } }],
    'GET /api/related-terms': [{ status: 200, body: noRelatedTerms }],
    'GET /api/affixes': [{ status: 200, body: { affixes: [] } }],
    'GET /api/split-words': [{ status: 200, body: { words: [] } }],
    'GET /api/beyond-words': [{ status: 200, body: { remembered: 0, waiting: 0, words: [] } }],
    'GET /api/queue': [{ status: 200, body: { items: [{ mode: 'review', word, section, next: { recalled: 3, easy: 9 } }], learnedToday: 0, recalledToday: 0, spare: [], knownToday: 0 } }],
  }
  vi.stubGlobal('scrollTo', vi.fn())
  vi.spyOn(Math, 'random').mockReturnValue(0)
  Element.prototype.scrollIntoView = vi.fn()
  vi.stubGlobal('fetch', async (url: string, init: RequestInit = {}) => {
    const method = init.method ?? 'GET'
    const key = `${method} ${url.replace(/(reviews|known|practice-answers|use-answers|reading-answers|exam-results|kept-sentences)\/.+/, '$1')}`
    requests.push({ key: `${method} ${url}`, body: typeof init.body === 'string' ? JSON.parse(init.body) : init.body, headers: new Headers(init.headers) })
    const queue = replies[key] ?? (/^GET .+\/readings\/\d+\/words$/.test(key) ? noWords : undefined)
    if (!queue) throw new Error(`unexpected request ${key}`)
    const reply = queue.length > 1 ? queue.shift()! : queue[0]
    return new Response(reply.body === undefined ? null : JSON.stringify(reply.body), { status: reply.status, headers: { 'Content-Type': reply.status < 400 ? 'application/json' : 'application/problem+json' } })
  })
})

afterEach(() => {
  cleanup()
  localStorage.clear()
  sessionStorage.clear()
  vi.unstubAllGlobals()
  window.history.replaceState(null, '', '/')
})

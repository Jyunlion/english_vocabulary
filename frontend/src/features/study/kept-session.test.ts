import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import type { Section, Word } from '@/lib/book'
import { dropFromTomorrow, keepSession, keepTomorrow, keptSession, loadSession } from './kept-session'
import { startSession, type Queue, type QueueItem } from './session'

type Reply = () => Promise<Response>

let replies: Record<string, Reply>

const answer = (queue: Queue) => async () => new Response(JSON.stringify(queue), { status: 200, headers: { 'Content-Type': 'application/json' } })
const offline: Reply = () => Promise.reject(new TypeError('offline'))

function item(id: number, headword: string): QueueItem {
  return { mode: 'review', word: { id, headword } as Word, section: {} as Section, next: { recalled: 3, easy: 9 } }
}

function queueOf(date: string, items: QueueItem[], spare: QueueItem[] = []): Queue {
  return { date, items, learnedToday: 0, recalledToday: 0, spare, knownToday: 0 }
}

const headwordsIn = (items: QueueItem[] = []) => items.map(({ word }) => word.headword)

beforeEach(() => {
  localStorage.clear()
  replies = {}
  vi.useFakeTimers({ now: new Date(2026, 2, 10, 20), toFake: ['Date'] })
  vi.stubGlobal('fetch', (url: string) => replies[url]())
})

afterEach(() => void vi.useRealTimers())

test('a word rated today is not asked again by the round saved for tomorrow, nor is the same word on another page', async () => {
  replies['/api/queue/tomorrow'] = answer(queueOf('2026-03-11', [item(1, 'kettle'), item(2, 'lantern'), item(3, 'Kettle')], [item(4, 'kettle'), item(5, 'ribbon')]))
  await keepTomorrow()
  dropFromTomorrow('kettle')
  vi.setSystemTime(new Date(2026, 2, 11, 9))
  replies['/api/queue'] = offline
  const session = await loadSession()
  expect(headwordsIn(session.pending)).toEqual(['lantern'])
  expect(headwordsIn(session.spare)).toEqual(['ribbon'])
})

test('a round for tomorrow left without words is not taken for a finished one', async () => {
  replies['/api/queue/tomorrow'] = answer(queueOf('2026-03-11', [item(1, 'kettle')]))
  await keepTomorrow()
  dropFromTomorrow('kettle')
  vi.setSystemTime(new Date(2026, 2, 11, 9))
  expect(keptSession()).toBeNull()
  replies['/api/queue'] = answer(queueOf('2026-03-11', [item(1, 'kettle')]))
  expect(headwordsIn((await loadSession(true)).pending)).toEqual(['kettle'])
})

test('an answer about tomorrow asked for before a rating does not bring the word back', async () => {
  let respond = () => {}
  const isAsked = new Promise<void>((asked) => {
    replies['/api/queue/tomorrow'] = () => {
      asked()
      return new Promise((resolve) => (respond = () => void answer(queueOf('2026-03-11', [item(1, 'kettle'), item(2, 'lantern')]))().then(resolve)))
    }
  })
  const keeping = keepTomorrow()
  await isAsked
  dropFromTomorrow('kettle')
  respond()
  await keeping
  vi.setSystemTime(new Date(2026, 2, 11, 9))
  expect(headwordsIn(keptSession()?.pending)).toEqual(['lantern'])
})

test('a word rated before tomorrow is asked for stays when the server says it is due', async () => {
  dropFromTomorrow('kettle')
  replies['/api/queue/tomorrow'] = answer(queueOf('2026-03-11', [item(1, 'kettle')]))
  await keepTomorrow()
  vi.setSystemTime(new Date(2026, 2, 11, 9))
  expect(headwordsIn(keptSession()?.pending)).toEqual(['kettle'])
})

test('the round of today keeps a word rated in it', () => {
  keepSession(startSession(queueOf('2026-03-10', [item(1, 'kettle')])))
  dropFromTomorrow('kettle')
  expect(headwordsIn(keptSession()?.pending)).toEqual(['kettle'])
})

import { expect, test } from 'vitest'
import type { Section, Word } from '@/lib/book'
import { afterLearning, afterRating, progress, returnsIn, startSession, stepsLeft, withNextReview, type QueueItem } from './session'

const next = { recalled: 2, easy: 8 }

function item(id: number, mode: QueueItem['mode']): QueueItem {
  return { mode, word: { id } as Word, section: {} as Section, next }
}

function start(...items: QueueItem[]) {
  return startSession({ date: '2026-03-05', items, learnedToday: 0, recalledToday: 0 })
}

test('a learned word comes back for recall at the end of the round', () => {
  const session = afterLearning(start(item(1, 'learn'), item(2, 'learn')))
  expect(session.pending.map(({ word, mode }) => [word.id, mode])).toEqual([
    [2, 'learn'],
    [1, 'review'],
  ])
  expect(progress(session)).toBe(0.25)
})

test('a forgotten word is asked again until it is recalled', () => {
  const forgotten = afterRating(start(item(1, 'review'), item(2, 'review')), 'forgot', 'first')
  expect(forgotten.pending.map(({ word }) => word.id)).toEqual([2, 1])
  expect(progress(forgotten)).toBe(0)
  expect(returnsIn('easy', forgotten.pending[1].next)).toBeNull()
  expect(withNextReview(forgotten, 'other', next).pending[1].next).toBeNull()
  expect(withNextReview(forgotten, 'first', next).pending[1].next).toEqual(next)
  const finished = afterRating(afterRating(forgotten, 'recalled', 'second'), 'easy', 'third')
  expect(finished.pending).toEqual([])
  expect(finished.recalled).toBe(2)
  expect(progress(finished)).toBe(1)
})

test('progress continues after an interruption', () => {
  const resumed = startSession({ date: '2026-03-05', items: [item(3, 'learn'), item(1, 'review')], learnedToday: 2, recalledToday: 1 })
  expect(stepsLeft(resumed)).toBe(3)
  expect(progress(resumed)).toBe(0.5)
})

test('each rating tells when the word returns', () => {
  const later = { recalled: 59, easy: 100 }
  expect(returnsIn('forgot', later)).toBe('今天再來')
  expect(returnsIn('recalled', later)).toBe('59 天後')
  expect(returnsIn('easy', later)).toBe('約 3 個月後')
})

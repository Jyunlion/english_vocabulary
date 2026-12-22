import { expect, test } from 'vitest'
import type { Section, Word } from '@/lib/book'
import { afterLearning, afterRating, progress, startSession, type QueueItem } from './session'

function item(id: number, mode: QueueItem['mode']): QueueItem {
  return { mode, word: { id } as Word, section: {} as Section }
}

test('a learned word comes back for recall at the end of the round', () => {
  const session = afterLearning(startSession([item(1, 'learn'), item(2, 'learn')]))
  expect(session.pending.map(({ word, mode }) => [word.id, mode])).toEqual([
    [2, 'learn'],
    [1, 'review'],
  ])
  expect(progress(session)).toBe(0.25)
})

test('a forgotten word is asked again until it is recalled', () => {
  const forgotten = afterRating(startSession([item(1, 'review'), item(2, 'review')]), 'forgot')
  expect(forgotten.pending.map(({ word }) => word.id)).toEqual([2, 1])
  expect(progress(forgotten)).toBe(0)
  const finished = afterRating(afterRating(forgotten, 'recalled'), 'easy')
  expect(finished.pending).toEqual([])
  expect(finished.recalled).toBe(2)
  expect(progress(finished)).toBe(1)
})

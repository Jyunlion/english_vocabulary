import { beforeEach, expect, test } from 'vitest'
import type { StudiedWord } from '@/features/book/api'
import { answer, keepPractice, practiceLeft, resumePractice, startPractice, undoAnswer, unfinishedPractices } from './kept-practice'

const words = [1, 2, 3].map((id) => ({ id })) as StudiedWord[]

beforeEach(() => localStorage.clear())

test('each practice keeps its own progress', () => {
  keepPractice('forgotten', answer(startPractice(words, 'sentence'), false))
  keepPractice('lookalikes', answer(startPractice(words, 'word'), true))
  expect(practiceLeft('forgotten')).toBe(2)
  expect(resumePractice('forgotten', words)).toMatchObject({ clue: 'sentence', total: 3 })
  expect(unfinishedPractices()).toEqual([
    { chosen: 'forgotten', left: 2 },
    { chosen: 'lookalikes', left: 3 },
  ])
  keepPractice('forgotten', { ...startPractice(words, 'word'), pending: [] })
  expect(unfinishedPractices()).toEqual([{ chosen: 'lookalikes', left: 3 }])
})

test('a practice that was only looked at is not kept', () => {
  const opening = startPractice(words, 'word')
  keepPractice('forgotten', opening)
  expect(unfinishedPractices()).toEqual([])
  keepPractice('forgotten', answer(opening, true))
  keepPractice('forgotten', opening)
  expect(unfinishedPractices()).toEqual([])
})

test('answers can be undone after coming back', () => {
  const opening = startPractice(words, 'word')
  const missed = answer(opening, true)
  keepPractice('forgotten', answer(missed, false))
  const resumed = resumePractice('forgotten', words)
  expect(resumed.missed).toEqual([opening.pending[0].id])
  const undone = undoAnswer(resumed, words)
  expect(undone).toEqual(missed)
  expect(undoAnswer(undone, words)).toEqual(opening)
})

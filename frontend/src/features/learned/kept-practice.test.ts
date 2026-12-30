import { beforeEach, expect, test } from 'vitest'
import type { StudiedWord } from '@/features/book/api'
import { answer, dropGoneWords, guessedWithHelp, keepClue, keepPractice, lastClueFirst, markScheduled, onlyThoseWith, practiceLeft, resumePractice, practicesToday, startPractice, undoAnswer, withHelp, withSkippedWords } from './kept-practice'

const words = [1, 2, 3].map((id) => ({ id })) as StudiedWord[]

beforeEach(() => localStorage.clear())

test('each practice keeps its own progress', () => {
  keepPractice('forgotten', answer(startPractice(words, 'sentence'), false))
  keepPractice('lookalikes', answer(startPractice(words, 'word'), true))
  expect(practiceLeft('forgotten')).toBe(2)
  expect(resumePractice('forgotten', words)).toMatchObject({ clue: 'sentence', total: 3 })
  expect(practicesToday()).toEqual([
    { chosen: 'forgotten', left: 2, missed: 0, scheduled: false },
    { chosen: 'lookalikes', left: 3, missed: 1, scheduled: false },
  ])
  keepPractice('forgotten', { ...startPractice(words, 'word'), pending: [] })
  expect(practicesToday()).toEqual([{ chosen: 'lookalikes', left: 3, missed: 1, scheduled: false }])
})

test('a practice that was only looked at is not kept', () => {
  const opening = startPractice(words, 'word')
  keepPractice('forgotten', opening)
  expect(practicesToday()).toEqual([])
  keepPractice('forgotten', answer(opening, true))
  keepPractice('forgotten', opening)
  expect(practicesToday()).toEqual([])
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

test('the words missed in a finished practice stay for the day', () => {
  const [first] = words
  const finished = answer(answer(startPractice([first], 'word'), true), false)
  keepPractice('forgotten', finished)
  expect(practicesToday()).toEqual([{ chosen: 'forgotten', left: 0, missed: 1, scheduled: false }])
  expect(resumePractice('forgotten', words, true)).toMatchObject({ pending: [], missed: [first.id] })
  const again = resumePractice('forgotten', words)
  expect(again).toMatchObject({ clue: null, missed: [] })
  keepPractice('forgotten', { ...again, clue: 'word' })
  expect(practicesToday()).toHaveLength(1)
  markScheduled('forgotten')
  expect(practicesToday()).toEqual([{ chosen: 'forgotten', left: 0, missed: 1, scheduled: true }])
  expect(resumePractice('forgotten', words, true).scheduled).toBe(true)
})

test('words that left the list are no longer counted as left', () => {
  const missed = answer(startPractice(words, 'word'), true)
  keepPractice('recent', missed)
  dropGoneWords('recent', words.filter(({ id }) => id !== missed.pending[0].id))
  expect(resumePractice('recent', words.filter(({ id }) => id !== missed.pending[0].id)).total).toBe(2)
  expect(practiceLeft('recent')).toBe(2)
  dropGoneWords('recent', [])
  expect(practicesToday()).toEqual([])
})

test('a word whose parts were shown counts as guessed with help, unless it was missed or left the list', () => {
  const opening = { ...startPractice(words, 'beyond'), pending: words }
  const right = answer(withHelp(opening, 1), false)
  const missed = answer(withHelp(right, 2), true)
  expect([opening, right, missed].map(guessedWithHelp)).toEqual([0, 1, 1])
  keepPractice('beyond', missed)
  expect(guessedWithHelp(resumePractice('beyond', words))).toBe(1)
  expect(guessedWithHelp(resumePractice('beyond', words.filter(({ id }) => id !== 2)))).toBe(1)
})

test('a finished practice keeps its result when other words are offered next', () => {
  const allMissed = words.reduce((practice) => answer(practice, true, { isLastTry: true }), startPractice(words, 'mixed-use'))
  keepPractice('mixed-uses', allMissed)
  dropGoneWords('mixed-uses', [words[0], { id: 9 } as StudiedWord])
  expect(practicesToday()).toEqual([{ chosen: 'mixed-uses', left: 0, missed: 3, scheduled: false }])
  expect(resumePractice('mixed-uses', words, true)).toMatchObject({ total: 3, missed: allMissed.missed })
})

test('words without a preposition are skipped and come back with another kind of practice', () => {
  const pattern = { phrase: 'lean on', meaning: '靠著', text: 'We lean on walls.', translation: '我們靠著牆。', focus: ['on'], wrong: ['of', 'by', 'to'] }
  const mixed = words.map((word) => (word.id === 2 ? { ...word, pattern } : word))
  const opening = onlyThoseWith(({ pattern }) => pattern, 'preposition', startPractice(mixed))
  expect(opening).toMatchObject({ clue: 'preposition', total: 1, pending: [{ id: 2 }] })
  keepPractice('forgotten', answer(opening, true))
  const resumed = resumePractice('forgotten', mixed)
  expect(resumed).toMatchObject({ clue: 'preposition', total: 1, pending: [{ id: 2 }], missed: [2] })
  const changed = withSkippedWords(resumed, mixed)
  expect(changed).toMatchObject({ clue: null, total: 3, missed: [2] })
  expect(changed.pending.map(({ id }) => id).toSorted()).toEqual([1, 2, 3])
  expect(withSkippedWords(changed, mixed)).toEqual(changed)
})

test('words missed before being skipped still count as missed', () => {
  const pattern = { phrase: 'lean on', meaning: '靠著', text: 'We lean on walls.', translation: '我們靠著牆。', focus: ['on'], wrong: ['of', 'by', 'to'] }
  const mixed = words.map((word) => (word.id === 2 ? { ...word, pattern } : word))
  const missedAll = words.reduce((practice) => answer(practice, true), startPractice(mixed, 'word'))
  const skipping = onlyThoseWith(({ pattern }) => pattern, 'preposition', missedAll)
  expect(skipping).toMatchObject({ total: 3, pending: [{ id: 2 }] })
  const finished = answer(skipping, false)
  expect(finished.total - finished.missed.length).toBe(0)
  expect(withSkippedWords(skipping, mixed).total).toBe(3)
  const undone = undoAnswer(skipping, mixed)
  expect(withSkippedWords(undone, mixed).pending.map(({ id }) => id).toSorted()).toEqual([1, 2, 3])
})

test('the kind of practice used last is offered first, unless only some words have it', () => {
  const choices = (['word', 'mixed', 'choice', 'preposition'] as const).map((clue) => ({ clue }))
  expect(lastClueFirst(choices)).toEqual(choices)
  keepClue('choice')
  keepClue('preposition')
  expect(lastClueFirst(choices).map(({ clue }) => clue)).toEqual(['choice', 'word', 'mixed', 'preposition'])
  expect(lastClueFirst(choices.slice(0, 2)).map(({ clue }) => clue)).toEqual(['word', 'mixed'])
})

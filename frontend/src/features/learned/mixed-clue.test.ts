import { expect, test } from 'vitest'
import type { StudiedWord } from '@/features/book/api'
import { mixedClue } from './mixed-clue'

const newSentence = { text: 'The pen is refillable.', translation: '這枝筆可以補充。', focus: ['refillable'] }
const pattern = { phrase: 'refill with', meaning: '用……裝滿', text: 'Refill it with ink.', translation: '用墨水裝滿它。', focus: ['with'], wrong: ['of', 'at', 'to'] }
const plain = { id: 1, headword: 'refillable', senses: [] } as unknown as StudiedWord
const full = { ...plain, options: [], newSentence, pattern } as StudiedWord

test('a word is asked every way it has material for, one way a day', () => {
  const week = Array.from({ length: 5 }, (_, index) => mixedClue(full, false, `2026-03-0${index + 1}`))
  expect(week.toSorted()).toEqual(['choice', 'fill-in', 'new-sentence', 'preposition', 'word'])
})

test('a word saved while reading, whose number is negative, is always asked some way', () => {
  const saved = { ...full, id: -10_000_001 }
  const week = Array.from({ length: 5 }, (_, index) => mixedClue(saved, false, `2026-03-0${index + 1}`))
  expect(week.toSorted()).toEqual(['choice', 'fill-in', 'new-sentence', 'preposition', 'word'])
})

test('a missed word is asked in another way, and one without material only by its spelling', () => {
  expect(mixedClue(full, true, '2026-03-01')).not.toBe(mixedClue(full, false, '2026-03-01'))
  expect(mixedClue(plain, true, '2026-03-01')).toBe('word')
})

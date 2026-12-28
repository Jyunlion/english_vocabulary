import { beforeEach, expect, test } from 'vitest'
import type { StudiedWord } from '@/features/book/api'
import type { Learned } from './api'
import { keep } from '@/lib/kept-today'
import { canMixUses, mixedUses, noteUseAsked } from './mixed-uses'

beforeEach(() => localStorage.clear())

const wordsFrom = (first: number, count: number) => Array.from({ length: count }, (_, place) => ({ id: first + place }) as StudiedWord)
const learned = (lists: Partial<Learned>) => lists as Learned
const countOf = (asks: Record<number, string>, clue: string) => Object.values(asks).filter((asked) => asked === clue).length

test('the kind missed most gets half of the ten questions', () => {
  localStorage.setItem('use-results', JSON.stringify({ preposition: [...Array(6).fill(false), ...Array(4).fill(true)], 'word-form': Array(10).fill(true) }))
  const { words, asks } = mixedUses(learned({ patterns: wordsFrom(1, 20), wordForms: wordsFrom(21, 20), nearSynonyms: wordsFrom(41, 10) }))
  expect(new Set(words.map(({ id }) => id)).size).toBe(10)
  expect(countOf(asks, 'preposition')).toBe(5)
  expect(countOf(asks, 'word-form')).toBeGreaterThan(1)
  expect(countOf(asks, 'near-synonym')).toBeGreaterThan(1)
})

test('kinds with few words are filled up from the others, and no word is asked twice', () => {
  const { words, asks } = mixedUses(learned({ patterns: wordsFrom(1, 20), wordForms: wordsFrom(1, 2) }))
  expect(words).toHaveLength(10)
  expect(Object.keys(asks)).toHaveLength(10)
})

test('mixing needs two kinds and ten words', () => {
  expect(canMixUses(learned({ patterns: wordsFrom(1, 20) }))).toBe(false)
  expect(canMixUses(learned({ patterns: wordsFrom(1, 5), wordForms: wordsFrom(1, 9) }))).toBe(false)
  expect(canMixUses(learned({ patterns: wordsFrom(1, 5), wordForms: wordsFrom(6, 5) }))).toBe(true)
})

test('questions already answered today are left for last', () => {
  const lists = learned({ patterns: wordsFrom(1, 20), wordForms: wordsFrom(21, 20) })
  for (const id of [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]) noteUseAsked('preposition', id)
  const { words } = mixedUses(lists)
  expect(words).toHaveLength(10)
  expect(words.every(({ id }) => id > 12)).toBe(true)
})

test('a new round is drawn once the last one is finished, unless its result is looked at', () => {
  const lists = learned({ patterns: wordsFrom(1, 20), wordForms: wordsFrom(21, 20) })
  keep('practices', { 'mixed-uses': { clue: 'mixed-use', total: 10, pending: [], missed: [3, 4], steps: [] } })
  expect(mixedUses(lists).words).toHaveLength(10)
  expect(mixedUses(lists, true).words.map(({ id }) => id)).toEqual([3, 4])
  keep('practices', { 'mixed-uses': { clue: 'mixed-use', total: 10, pending: [5], missed: [3], steps: [] } })
  expect(mixedUses(lists).words.map(({ id }) => id)).toEqual([5, 3])
})

test('a word missed and still waiting is listed once after coming back', () => {
  const lists = learned({ patterns: wordsFrom(1, 20), wordForms: wordsFrom(21, 20) })
  keep('practices', { 'mixed-uses': { clue: 'mixed-use', total: 10, pending: [5, 3], missed: [3], steps: [] } })
  expect(mixedUses(lists).words.map(({ id }) => id)).toEqual([5, 3])
})

import { afterEach, expect, test } from 'vitest'
import type { StudiedWord } from './api'
import { keepPlace, keptPlaceIn, unlearnedIn, type UnlearnedWord } from './known-words'

const listed = (id: number, page: number, frequency: UnlearnedWord['frequency']): UnlearnedWord => ({ id, page, frequency, headword: `sample${id}`, senses: [] })
const words = [listed(1, 10, 'common'), listed(2, 300, 'common'), listed(3, 5, ''), listed(4, 200, ''), listed(5, 1, 'rare')]

afterEach(() => localStorage.clear())

test('picking goes on from the word that was next', () => {
  expect(keptPlaceIn(words)).toBe(0)
  keepPlace(words[3])
  expect(keptPlaceIn(words)).toBe(3)
})

test('picking goes on from the following word when the next one has been learned since', () => {
  keepPlace(words[1])
  expect(keptPlaceIn(words.filter(({ id }) => id !== 2))).toBe(1)
  keepPlace(words[2])
  expect(keptPlaceIn(words.filter(({ id }) => id !== 3))).toBe(2)
  keepPlace(words[4])
  expect(keptPlaceIn(words.slice(0, 4))).toBe(0)
})

test('without a connection the words already started are left out', () => {
  const word = (id: number, headword: string, dueInDays: number | null = null, frequency: UnlearnedWord['frequency'] = '') => ({ id, headword, dueInDays, frequency }) as StudiedWord
  const every = [word(1, 'plain'), word(2, 'Twice'), word(3, 'due', 4), word(4, 'usual', null, 'common'), word(6, 'due'), word(7, 'other'), word(5, 'twice')]
  const left = (changes: Partial<Parameters<typeof unlearnedIn>[1]> = {}) => unlearnedIn(every, { waiting: [], ...changes }).map(({ id }) => id)
  expect(left()).toEqual([4, 1, 2, 7])
  const known = { path: '/words/1/known/a', method: 'PUT' as const }
  expect(left({ waiting: [known, { path: '/words/7/card', method: 'PUT' }] })).toEqual([4, 2])
  expect(left({ waiting: [known, { path: '/words/1/reviews/a', method: 'DELETE' }] })).toEqual([4, 1, 2, 7])
  expect(left({ listed: [{ ...listed(9, 1, ''), headword: 'twice' }, { ...listed(1, 1, ''), headword: 'plain' }] })).toEqual([1, 2])
})

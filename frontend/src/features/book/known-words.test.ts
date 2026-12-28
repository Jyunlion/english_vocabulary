import { afterEach, expect, test } from 'vitest'
import { keepPlace, keptPlaceIn, type UnlearnedWord } from './known-words'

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

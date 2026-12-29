import { expect, test } from 'vitest'
import { widestRunEms } from './headword-width'

test('a word with wide letters needs more room than one with as many narrow letters', () => {
  expect(widestRunEms('mammal')).toBeGreaterThan(widestRunEms('tidily'))
})

test('a phrase needs the room of its longest word, because it can break at spaces', () => {
  expect(widestRunEms('refill a')).toBe(widestRunEms('refill'))
})

import { expect, test } from 'vitest'
import { allowedTypos, closestSpellings, typosBetween } from './typos'

test('swapped, missing and wrong letters each count once', () => {
  expect(typosBetween('latnern', 'lantern')).toBe(1)
  expect(typosBetween('lanten', 'lantern')).toBe(1)
  expect(typosBetween('kettel', 'lantern')).toBeGreaterThan(2)
})

test('short words and Chinese allow no typos', () => {
  expect(['pen', '水壺', 'kettle', 'lantern'].map(allowedTypos)).toEqual([0, 0, 1, 2])
})

test('one typo away counts as close, swapped letters first', () => {
  const words = ['relieve', 'receive', 'friend', 'pen', 'lantern']
  expect(closestSpellings(words, 'Recieve')).toEqual(['receive', 'relieve'])
  expect(closestSpellings(words, 'lanterns')).toEqual(['lantern'])
  expect(closestSpellings(['tariff', 'terrify'], 'tarrif')).toEqual(['tariff'])
  expect(closestSpellings(words, 'pem')).toEqual([])
  expect(closestSpellings(words, '水壺')).toEqual([])
})

import { expect, test } from 'vitest'
import { allowedTypos, typosBetween } from './typos'

test('swapped, missing and wrong letters each count once', () => {
  expect(typosBetween('latnern', 'lantern')).toBe(1)
  expect(typosBetween('lanten', 'lantern')).toBe(1)
  expect(typosBetween('kettel', 'lantern')).toBeGreaterThan(2)
})

test('short words and Chinese allow no typos', () => {
  expect(['pen', '水壺', 'kettle', 'lantern'].map(allowedTypos)).toEqual([0, 0, 1, 2])
})

import { expect, test } from 'vitest'
import { textHash } from './text-hash'

test('texts of the same length get different hashes, the same text always the same one', () => {
  const texts = ['', 'a', 'b', 'ab', 'ba', 'My umbrella is green.', 'My umbrella is brown.', 'My umbrella is green!', '我的雨傘是綠色的', '我的雨傘是藍色的']
  expect(new Set(texts.map(textHash)).size).toBe(texts.length)
  expect(textHash('My umbrella is green.')).toBe(textHash(['My umbrella', 'is green.'].join(' ')))
  for (const text of texts) expect(textHash(text)).toMatch(/^[0-9a-f]{16}$/)
})

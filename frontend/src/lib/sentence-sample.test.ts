import { expect, test } from 'vitest'
import { sampleAround } from './sentence-sample'

test('a sample starts shortly before the word it is about', () => {
  expect(sampleAround({ text: 'After the long rain she bought a refillable pen.', focus: ['refillable'] })).toBe('…she bought a refillable pen.')
})

test('a sentence that starts with the word, or does not have it, is left whole', () => {
  expect(sampleAround({ text: 'My pen is\nrefillable.', focus: ['refillable'] })).toBe('My pen is refillable.')
  expect(sampleAround({ text: 'It can be used again.', focus: null })).toBe('It can be used again.')
})

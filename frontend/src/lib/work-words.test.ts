import { expect, test } from 'vitest'
import { workWordsFor } from './work-words'

test('a work term gives everyday words with short meanings of their own', () => {
  expect(Object.keys(workWordsFor('專案'))).toEqual(['project'])
  expect(workWordsFor('權限')).toHaveProperty('permission')
})

test('a term that is not from work gives nothing', () => {
  expect(workWordsFor('燈')).toEqual({})
})

import { expect, test } from 'vitest'
import type { SearchResult } from './api'
import { searchWords, similarWords } from './offline-copy'

function word(id: number, headword: string, more: Partial<SearchResult> = {}) {
  return { id, headword, senses: [{ partOfSpeech: '名', meaning: `意思${id}` }], related: [], note: '', ...more } as SearchResult
}

const words = [
  word(1, 'lanternfish'),
  word(2, 'lantern'),
  word(3, 'glow', { related: [{ relation: 'synonym', term: 'lantern', partOfSpeech: '', meaning: '' }] }),
  word(4, 'carry', { note: '提著 lantern' }),
  word(5, 'kettle', { senses: [{ partOfSpeech: '名', meaning: '水壺' }] }),
]

test('exact words come first, then related words, longer words and notes', () => {
  const found = searchWords(words, 'Lanterns')
  expect(found.map(({ headword }) => headword)).toEqual(['lantern', 'glow'])
  expect(searchWords(words, 'lantern').map(({ headword }) => headword)).toEqual(['lantern', 'glow', 'lanternfish', 'carry'])
})

test('a word found through a related word says which one', () => {
  const [exact, related] = searchWords(words, 'lantern')
  expect(exact.via).toBeNull()
  expect(related.via?.term).toBe('lantern')
})

test('a phrase is found by any of its words', () => {
  const phrase = word(6, 'plentiful', { related: [{ relation: 'synonym', term: 'a store of', partOfSpeech: '', meaning: '' }] })
  expect(searchWords([phrase], 'store')[0].via?.term).toBe('a store of')
  expect(searchWords([phrase], 'tore')).toEqual([])
})

test('words are found by a Chinese meaning', () => {
  expect(searchWords(words, '水壺').map(({ headword }) => headword)).toEqual(['kettle'])
  expect(searchWords(words, '沒有')).toEqual([])
})

test('a misspelled word finds the closest ones', () => {
  expect(similarWords(words, 'latnern').map(({ headword }) => headword)).toEqual(['lantern'])
  expect(similarWords(words, 'ketle').map(({ headword }) => headword)).toEqual(['kettle'])
  expect(similarWords(words, 'xyzxyz')).toEqual([])
})

test('a meaning worded differently finds the closest ones', () => {
  const meaning = (id: number, headword: string, text: string) => word(id, headword, { senses: [{ partOfSpeech: '形', meaning: text }] })
  const meanings = [meaning(1, 'empty', '空的'), meaning(2, 'uninhabited', '無人居住的'), meaning(3, 'deserted', '沒有人住的')]
  expect(similarWords(meanings, '沒人住').map(({ headword }) => headword)).toEqual(['deserted', 'uninhabited'])
  expect(similarWords(meanings, '人')).toEqual([])
})

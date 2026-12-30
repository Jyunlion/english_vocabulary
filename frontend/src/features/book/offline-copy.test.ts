import { expect, test } from 'vitest'
import type { SearchResult } from './api'
import type { OfflineCopy } from './offline-copy'
import { paragraphsUsing, searchWords, similarWords, withProgress } from './offline-copy'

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

test('a Chinese meaning finds the closest first, and names the related word that has it', () => {
  const meaning = (id: number, headword: string, text: string, more: Partial<SearchResult> = {}) => word(id, headword, { senses: [{ partOfSpeech: '動', meaning: text }], ...more })
  const derived = meaning(1, 'aloof', '冷淡的', { related: [{ relation: 'synonym', term: 'far', partOfSpeech: '', meaning: '遠的' }, { relation: 'derivative', term: 'borrowing', partOfSpeech: '', meaning: '借用' }] })
  const found = searchWords([derived, meaning(2, 'almost', '借用品'), meaning(3, 'exact', '租；借用')], '借用')
  expect(found.map(({ headword }) => headword)).toEqual(['exact', 'almost', 'aloof'])
  expect(found.map(({ via }) => via?.term)).toEqual([undefined, undefined, 'borrowing'])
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

test('progress that arrives alone is put into the saved copy', () => {
  const mixUps = [{ tip: '一個是燈，一個是魚', others: [] }]
  const reading = { id: 3, title: 'A Lamp', finished: false, gapsRight: null, wordIds: [1] }
  const copy = { content: 'abc', words: [word(1, 'lantern', { status: 'new', known: false, dueInDays: null }), word(2, 'glow', { status: 'learning', known: false, dueInDays: 0, mixUps })], readings: [reading] } as unknown as OfflineCopy
  const updated = withProgress(copy, {
    words: [{ id: 1, status: 'learning', known: false, dueInDays: 1, mixUps }, { id: 2, status: 'firm', known: false, dueInDays: 30 }],
    readings: [{ id: 3, finished: true, gapsRight: 4 }],
  })
  expect(updated.content).toBe('abc')
  expect(updated.words[0]).toMatchObject({ headword: 'lantern', status: 'learning', dueInDays: 1, mixUps })
  expect(updated.words[1]).toMatchObject({ headword: 'glow', status: 'firm', dueInDays: 30, mixUps: undefined })
  expect(updated.readings[0]).toMatchObject({ title: 'A Lamp', finished: true, gapsRight: 4, wordIds: [1] })
})

test('a page, a track or a phrase from the book finds its words', () => {
  const example = { text: 'They don’t mind the old stone bridge.', translation: '', focus: ['bridge'], audio: null }
  const placed = [word(1, 'lantern', { page: 1, track: 1 }), word(2, 'bridge', { page: 3, track: 59, examples: [example] })]
  const found = (text: string) => searchWords(placed, text).map(({ headword }) => headword)
  expect(found('第3頁')).toEqual(['bridge'])
  expect(found('1')).toEqual(['lantern'])
  expect(found('MP3 059')).toEqual(['bridge'])
  expect(found('第9頁')).toEqual([])
  expect(found("don't mind")).toEqual(['bridge'])
  expect(found('Old stone bridge')).toEqual(['bridge'])
  expect(found('stone')).toEqual([])
})

test('paragraphs using a word come in the order of the site: own articles, then finished stories, then by page', () => {
  const reading = (id: number, page: number, text: string, more = {}) => ({ id, page, title: `Story ${id}`, translation: '短文', own: false, finished: false, paragraphs: [{ text: 'It rained.', translation: '下雨了。', focus: [] }, { text, translation: '中文。', focus: [] }], ...more })
  const readings = [
    reading(1, 1, 'We postponed it.', { translation: '第 1 集（連載）' }),
    reading(2, 9, 'They postpone it.'),
    reading(3, 2, 'She Postponed it.'),
    reading(4, 1, 'The outpostponed is no word.'),
    reading(5, 20, 'I postpone it.', { finished: true }),
    reading(6, 99, 'Please postpone it.', { own: true }),
  ]
  expect(paragraphsUsing(readings, ['postpone', 'postponed']).map(({ readingId }) => readingId)).toEqual([6, 5, 3, 2])
  expect(paragraphsUsing(readings, ['postponed'])).toEqual([{ readingId: 3, title: 'Story 3', text: 'She Postponed it.', translation: '中文。' }])
})

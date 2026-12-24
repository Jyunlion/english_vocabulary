import { beforeEach, expect, test } from 'vitest'
import type { Paragraph, StudiedWord } from '@/features/book/api'
import { clozeOf, drawCloze, emptyBlanks, fill, keepCloze, keptCloze, rightAnswers, startAttempt } from './cloze'

const base = { status: 'learning', related: [] } as unknown as StudiedWord

function wordsFrom(entries: [headword: string, partOfSpeech: string, meaning: string][], firstId = 1): StudiedWord[] {
  return entries.map(([headword, partOfSpeech, meaning], index) => ({ ...base, id: firstId + index, headword, senses: [{ partOfSpeech, meaning }] }))
}

const words = wordsFrom([
  ['bakery', '名', '麵包店'],
  ['whistle', '動', '吹哨'],
  ['gloomy', '形', '陰暗'],
  ['ladder', '名', '梯子'],
  ['borrow', '動', '借用'],
  ['sturdy', '形', '堅固'],
  ['lantern', '名', '燈籠'],
  ['wander', '動', '漫步'],
])
const others = wordsFrom(
  [
    ['pillow', '名', '枕頭'],
    ['harvest', '名', '收成'],
    ['swiftly', '副', '迅速'],
    ['shop', '名', '商店'],
  ],
  50,
)
const story: Paragraph[] = [
  { text: 'The bakery opened late. Tom whistled at the gloomy sky.', translation: '', focus: ['bakery', 'whistled', 'gloomy'] },
  { text: 'He needed a ladder. He borrowed one that looked sturdy.', translation: '', focus: ['ladder', 'borrowed', 'sturdy'] },
  { text: 'At night he lit a lantern. Then he wandered home.', translation: '', focus: ['lantern', 'wandered'] },
]

function drawnMany(...given: Parameters<typeof drawCloze>) {
  return Array.from({ length: 30 }, () => drawCloze(...given)!)
}

beforeEach(() => localStorage.clear())

test('blanks are spread out: at most two in a paragraph and one in a sentence', () => {
  for (const { blanks } of drawnMany(story, words)) {
    expect(blanks).toHaveLength(6)
    expect(blanks.map(({ paragraph }) => paragraph)).toEqual([0, 0, 1, 1, 2, 2])
    expect(new Set(blanks.map(({ paragraph, sentence }) => `${paragraph} ${sentence}`)).size).toBe(6)
  }
})

test('the bank holds the words as written and two more learned ones of the same kind that mean something else', () => {
  for (const { blanks, bank } of drawnMany(story, words, [...words, ...others])) {
    const forms = bank.map(({ form }) => form)
    expect(blanks.every(({ form }) => forms.includes(form))).toBe(true)
    expect(forms).toContain('wandered')
    expect(forms.filter((form) => !blanks.some((blank) => blank.form === form)).sort()).toEqual(['harvest', 'pillow'])
  }
})

test('no more than eight blanks are made', () => {
  const entries = [...'山川日月星雨雪風雷電花草'].map((meaning, index): [string, string, string] => [`word${'abcdefghijkl'[index]}`, '名', meaning])
  const paragraphs = entries.map(([headword]) => ({ text: `I saw ${headword} there.`, translation: '', focus: [headword] }))
  expect(drawCloze(paragraphs, wordsFrom(entries))!.blanks).toHaveLength(8)
})

test('a word written twice, starting a sentence or not learned is not blanked', () => {
  const twice = [...story, { text: 'Lanterns are warm. She hid a pillow. Harvest came.', translation: '', focus: ['Lanterns', 'pillow', 'Harvest'] }]
  for (const { blanks } of drawnMany(twice, [...words, ...others])) {
    const headwords = blanks.map(({ word }) => word.headword)
    expect(headwords).toContain('pillow')
    expect(headwords).not.toContain('lantern')
    expect(headwords).not.toContain('harvest')
  }
  expect(drawCloze(story, words.map((word, index) => (index < 4 ? word : { ...word, status: 'new' })))).toBeNull()
})

test('words that mean nearly the same are not blanked together', () => {
  const alike = words.map((word) => (word.headword === 'wander' ? { ...word, related: [{ relation: 'synonym' as const, term: 'whistle', partOfSpeech: '動', meaning: '測試' }] } : word))
  for (const { blanks } of drawnMany(story, alike)) {
    const headwords = blanks.map(({ word }) => word.headword)
    expect(headwords.includes('wander') && headwords.includes('whistle')).toBe(false)
  }
})

test('a used word moves to another blank, and the attempt is kept as numbers', () => {
  const cloze = drawCloze(story, words, others)!
  const opening = startAttempt(cloze)
  const [first, second] = opening.blanks
  const moved = fill(fill(fill(opening, 0, first), 1, second), 2, first)
  expect(moved.answers.slice(0, 3)).toEqual([null, second, first])
  expect(emptyBlanks(moved)).toEqual([0, 3, 4, 5])
  expect(rightAnswers(moved)).toBe(1)
  expect(fill(moved, 1, null).answers[1]).toBeNull()
  keepCloze(3, moved)
  expect(keptCloze(3)).toEqual(moved)
  expect(keptCloze(4)).toBeNull()
  expect(localStorage.getItem('word-bank-clozes')).not.toContain('whistled')
  expect(clozeOf(moved, story, words, others)).toEqual(cloze)
  expect(clozeOf(moved, story.slice(0, 1), words, others)).toBeNull()
})

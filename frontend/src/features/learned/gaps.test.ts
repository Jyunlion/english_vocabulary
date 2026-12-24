import { expect, test } from 'vitest'
import { fillGap, keepGaps, keptGaps, piecesOf, startGaps } from './gaps'

const paragraphs = [
  { text: 'He sat on his box, on time.', translation: '', focus: [] },
  { text: 'It’s late. Bring its lid', translation: '', focus: [] },
]
const gaps = [
  { paragraph: 1, answer: 'his', distractors: ['he', 'him', 'himself'], explanation: '所有格' },
  { paragraph: 2, answer: 'its', distractors: ['it’s', 'it', 'itself'], explanation: '所有格' },
  { paragraph: 2, answer: 'lid', distractors: ['lids', 'led', 'lad'], explanation: '單數' },
]

test('each blank takes the place of its whole word and the rest of the text stays', () => {
  const pieces = piecesOf(paragraphs, gaps)
  expect(pieces[0]).toEqual([{ text: 'He sat on ' }, { text: 'his', blank: 0 }, { text: ' box, on time.' }])
  expect(pieces[1]).toEqual([{ text: 'It’s late. Bring ' }, { text: 'its', blank: 1 }, { text: ' ' }, { text: 'lid', blank: 2 }])
})

test('answers are kept until the options of the passage change', () => {
  const attempt = fillGap(startGaps(gaps), 1, 'it’s')
  expect(attempt.options[1].toSorted()).toEqual(['it', 'its', 'itself', 'it’s'])
  keepGaps(3, attempt)
  expect(keptGaps(3, gaps)?.answers).toEqual([null, 'it’s', null])
  expect(keptGaps(4, gaps)).toBeNull()
  expect(keptGaps(3, gaps.slice(1))).toBeNull()
  expect(keptGaps(3, gaps.with(1, { ...gaps[1], distractors: ['it’s', 'it', 'his'] }))).toBeNull()
})

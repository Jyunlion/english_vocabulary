import { expect, test } from 'vitest'
import { canListen, clipsOf } from './clips'

const audio = { start: 0, end: 1 }
const sentence = { start: 2, end: 4 }
const example = { text: 'A sample.', translation: '一個樣本。', focus: [], audio: null }

test('a word is played twice before its sentences', () => {
  expect(clipsOf({ audio, examples: [{ ...example, audio: sentence }, example] })).toEqual([audio, audio, sentence])
  expect(clipsOf({ audio: null, examples: [{ ...example, audio: sentence }] })).toEqual([])
})

test('listening needs at least one word with sound', () => {
  expect(canListen([{ audio: null }, { audio }])).toBe(true)
  expect(canListen([{ audio: null }])).toBe(false)
})

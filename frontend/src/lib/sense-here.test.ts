import { expect, test } from 'vitest'
import { senseHere, withoutLoneQuotes } from './sense-here'

const note = '筆記；字條；音符；鈔票'
const right = '正確的；右邊；（right away）馬上；權利'

test('the meaning found in the translated sentence is the one used here', () => {
  const passage = { text: 'He paid with a note. She wrote it down.', translation: '他用一張鈔票付錢。她寫了筆記。' }
  expect(senseHere('note', note, passage)).toBe('鈔票')
})

test('nothing is picked when no meaning or several meanings fit', () => {
  expect(senseHere('note', note, { text: 'He left a note.', translation: '他留了一張紙。' })).toBeNull()
  expect(senseHere('note', note, { text: 'He left a note.', translation: '他把字條夾在筆記裡。' })).toBeNull()
  expect(senseHere('note', note, { text: 'He left a note.' })).toBeNull()
  expect(senseHere('note', '筆記', { text: 'He left a note.', translation: '他留了筆記。' })).toBeNull()
})

test('one character is enough only when the sentences match one to one', () => {
  const well = '很好地；健康的；井'
  expect(senseHere('well', well, { text: 'The well is dry.', translation: '那口井乾了。' })).toBe('井')
  expect(senseHere('well', well, { text: 'The well is dry. We left.', translation: '那口井乾了，我們就走了。' })).toBeNull()
})

test('only nearby sentences count when the translation is divided differently', () => {
  const last = '最後的；持續；上一個'
  const text = 'The storm went on. The house fell. We built it again. It was slow. She came last week. They spoke.'
  expect(senseHere('last', last, { text, translation: '暴風雨持續了三天，房子倒了。我們重建，很慢。上禮拜她來過。他們談了話。' })).toBeNull()
})

test('endings and notes in the meaning are left out of the comparison', () => {
  expect(senseHere('right', right, { text: 'Everyone has the right to speak.', translation: '每個人都有說話的權利。' })).toBe('權利')
  expect(senseHere('right', right, { text: 'You are right.', translation: '你是正確。' })).toBe('正確的')
})

test('a sentence cut out of a longer speech has no lone quotation mark', () => {
  expect(withoutLoneQuotes('I owe the money to them.”')).toBe('I owe the money to them.')
  expect(withoutLoneQuotes('“Then I paid.')).toBe('Then I paid.')
  expect(withoutLoneQuotes('“Come in,” she said.')).toBe('“Come in,” she said.')
})

test('a sense written for the passage comes before the one guessed from the translation', () => {
  const passage = { text: 'It landed face down.', translation: '它面朝下落地。', senses: { face: '（face down）面朝下' } }
  expect(senseHere('face', '（鐘錶的）面；臉', passage)).toBe('（face down）面朝下')
  expect(senseHere('Face', '臉', passage)).toBe('（face down）面朝下')
  expect(senseHere('landed', '降落；土地', passage)).toBeNull()
})

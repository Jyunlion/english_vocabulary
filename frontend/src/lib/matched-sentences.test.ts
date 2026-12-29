import { expect, test } from 'vitest'
import { matchedSentences, translatedSentences, translationOfExcerpt } from './matched-sentences'

const paragraph = {
  text: 'The shop was dark. Nobody answered the bell. “Is anyone here?” asked Lena. She waited for ten minutes, and then she put the letter under the door.',
  translation: '店裡很暗，按了鈴也沒有人應。「有人在嗎？」蕾娜問。她等了十分鐘，然後把信塞進門縫裡。',
}

test('two sentences translated as one are kept together, and a question stays with who asked it', () => {
  expect(matchedSentences(paragraph.text, paragraph.translation)).toEqual([
    { texts: ['The shop was dark.', 'Nobody answered the bell.'], translation: '店裡很暗，按了鈴也沒有人應。' },
    { texts: ['“Is anyone here?” asked Lena.'], translation: '「有人在嗎？」蕾娜問。' },
    { texts: ['She waited for ten minutes, and then she put the letter under the door.'], translation: '她等了十分鐘，然後把信塞進門縫裡。' },
  ])
})

test('an excerpt shows only the translation of its own sentences', () => {
  expect(translationOfExcerpt('Nobody answered the bell.', paragraph)).toBe('店裡很暗，按了鈴也沒有人應。')
  expect(translationOfExcerpt('Nobody answered the bell. “Is anyone here?” asked Lena.', paragraph)).toBe('店裡很暗，按了鈴也沒有人應。「有人在嗎？」蕾娜問。')
  expect(translationOfExcerpt('Something else.', paragraph)).toBe(paragraph.translation)
  expect(translationOfExcerpt('A word.', { text: 'A word.', translation: '' })).toBe('')
})

test('a sentence cut out of a longer speech gets its quotation marks back', () => {
  const speech = { text: '“The road is closed today. You can take the bus.”', translation: '「這條路今天封閉。你可以搭公車。」' }
  expect(translatedSentences(speech)).toEqual([
    { text: '“The road is closed today.', translation: '「這條路今天封閉。」' },
    { text: 'You can take the bus.”', translation: '「你可以搭公車。」' },
  ])
  expect(translationOfExcerpt('“You can take the bus.”', speech)).toBe('「你可以搭公車。」')
})

test('a sentence without a translation of its own shows none', () => {
  expect(translatedSentences({ text: 'One. Two.' })).toEqual([{ text: 'One.', translation: '' }, { text: 'Two.', translation: '' }])
})

test('a short sentence after a long one keeps its own translation', () => {
  const text = 'The office was in a terrible state. Rain came through the ceiling, and the old chairs by the window were certainly not fit to sit on. Yet nobody was angry.'
  const translation = '辦公室的狀況很糟。雨水從天花板漏下來，窗邊的舊椅子當然也不能坐。可是沒有人對這件事生氣。'
  expect(matchedSentences(text, translation).map((matched) => matched.translation)).toEqual(['辦公室的狀況很糟。', '雨水從天花板漏下來，窗邊的舊椅子當然也不能坐。', '可是沒有人對這件事生氣。'])
})

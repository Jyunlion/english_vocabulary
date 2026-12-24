import { expect, test } from 'vitest'
import type { StudiedWord } from '@/features/book/api'
import { heardSentence, similarSoundingOptions } from './heard-sentence'

const audio = { start: 0, end: 1 }

function word(headword: string, pronunciation = headword, text = `They saw the ${headword} today.`) {
  return { headword, pronunciations: [pronunciation], senses: [{ partOfSpeech: '名', meaning: `${headword} 的意思` }], examples: [{ text, translation: '', focus: [headword], audio }] } as unknown as StudiedWord
}

test('only a recorded sentence with the word itself can be asked', () => {
  const lamp = word('lamp')
  expect(heardSentence(lamp)).toBe(lamp.examples[0])
  expect(heardSentence({ ...lamp, examples: [{ ...lamp.examples[0], audio: null }] })).toBeNull()
  expect(heardSentence({ ...lamp, examples: [{ ...lamp.examples[0], focus: ['lamps'] }] })).toBeNull()
})

test('the options look like the word, without ones that sound the same or are also in the sentence', () => {
  const heard = word('stair', 'ster', 'The stain on the stair is new.')
  const pool = [heard, word('stare', 'ster'), word('stain'), word('star'), word('start'), word('chair'), word('elephant'), word('star')]
  const terms = similarSoundingOptions(heard, pool).map(({ term }) => term)
  expect(terms[0]).toBe('stair')
  expect(terms.slice(1).toSorted()).toEqual(['chair', 'star', 'start'])
})

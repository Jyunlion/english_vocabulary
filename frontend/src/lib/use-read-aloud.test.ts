import { expect, test } from 'vitest'
import { lineOf, sentences, speakersOf } from './use-read-aloud'

test('a paragraph is read sentence by sentence without losing any text', () => {
  const paragraph = 'Dr. Lin saw it rise 0.74 degrees. “Stop!” she said. “Did it work?” Nobody knew (yet).'
  expect(sentences(paragraph)).toEqual(['Dr. Lin saw it rise 0.74 degrees.', '“Stop!” she said.', '“Did it work?”', 'Nobody knew (yet).'])
})

test('a title before a name does not end the sentence', () => {
  expect(sentences('Ms. Park met Mrs. Lane near St. Mary Street. It was late.')).toEqual(['Ms. Park met Mrs. Lane near St. Mary Street.', 'It was late.'])
  expect(sentences('The box said J. R. Hall. So did I. Nobody knew him.')).toEqual(['The box said J. R. Hall.', 'So did I.', 'Nobody knew him.'])
})

test('people who speak more than once in a conversation get their own voice, without their name being read', () => {
  const talk = ['Notice: The shop is open.', 'Ann: Can I help you?', 'Mr. Lee: Yes, please.', 'Ann: This way.', 'Mr. Lee: Thanks: you are kind.']
  const speakers = speakersOf(talk)
  expect(speakers).toEqual(['Ann', 'Mr. Lee'])
  expect(talk.map((line) => lineOf(line, speakers))).toEqual([
    { speaker: -1, words: 'Notice: The shop is open.' },
    { speaker: 0, words: 'Can I help you?' },
    { speaker: 1, words: 'Yes, please.' },
    { speaker: 0, words: 'This way.' },
    { speaker: 1, words: 'Thanks: you are kind.' },
  ])
})

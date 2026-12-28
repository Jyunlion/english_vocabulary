import { expect, test } from 'vitest'
import { isSecondSentenceNext, noteSentenceAsked, takeBackSentence } from './sentence-turns'

test('the two sentences of a question take turns', () => {
  expect(isSecondSentenceNext('preposition', 7, false)).toBe(false)
  noteSentenceAsked('preposition', 7, false)
  expect(isSecondSentenceNext('preposition', 7, false)).toBe(true)
  expect(isSecondSentenceNext('collocation', 7, false)).toBe(false)
  noteSentenceAsked('preposition', 7, true)
  expect(isSecondSentenceNext('preposition', 7, false)).toBe(false)
})

test('taking an answer back asks the same sentence again', () => {
  for (const wasSecond of [false, true]) {
    noteSentenceAsked('word-form', 7, wasSecond)
    takeBackSentence('word-form', 7)
    expect(isSecondSentenceNext('word-form', 7, !wasSecond)).toBe(wasSecond)
  }
})

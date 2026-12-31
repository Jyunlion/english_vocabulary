import { afterEach, expect, test } from 'vitest'
import { isTodayQuiet, keepTodayQuiet, promptFor, reviewStyle, setReviewStyle } from './review-style'

afterEach(() => localStorage.clear())

const familiar = { recalled: 20 }
const audio = { start: 0, end: 1 }

test('the choice made before there were three of them is kept', () => {
  setReviewStyle('word')
  expect(reviewStyle()).toBe('word')
  localStorage.setItem('review-with-sentences', 'on')
  expect(reviewStyle()).toBe('sentence')
  setReviewStyle('mixed')
  expect(reviewStyle()).toBe('mixed')
})

test('reviews ask by sound too until another way is chosen', () => {
  expect(reviewStyle()).toBe('mixed')
})

test('mixed reviews ask in turn, and differently on the next day', () => {
  const prompts = [1, 2, 3, 4].map((id) => promptFor({ word: { id, audio }, next: familiar }, 'mixed', { day: '2026-03-10' }))
  expect(prompts.toSorted()).toEqual(['sentence', 'sound', 'sound', 'word'])
  const [first] = prompts
  expect(promptFor({ word: { id: 1, audio }, next: familiar }, 'mixed', { day: '2026-03-10' })).toBe(first)
  expect(promptFor({ word: { id: 1, audio }, next: familiar }, 'mixed', { day: '2026-03-11' })).not.toBe(first)
})

test('a word that is still new is asked as it was learned', () => {
  for (const id of [1, 2, 3, 4]) {
    expect(promptFor({ word: { id, audio }, next: { recalled: 2 } }, 'mixed')).toBe('word')
    expect(promptFor({ word: { id, audio }, next: null }, 'mixed')).toBe('word')
  }
})

test('a word without a recording is never asked by its sound', () => {
  for (const id of [1, 2, 3, 4]) expect(promptFor({ word: { id, audio: null }, next: familiar }, 'mixed')).not.toBe('sound')
})

test('a quiet day has no sound prompts until the way of asking is chosen again', () => {
  keepTodayQuiet()
  expect(isTodayQuiet()).toBe(true)
  for (const id of [1, 2, 3, 4]) expect(promptFor({ word: { id, audio }, next: familiar }, 'mixed', { isQuiet: true })).not.toBe('sound')
  setReviewStyle('mixed')
  expect(isTodayQuiet()).toBe(false)
})

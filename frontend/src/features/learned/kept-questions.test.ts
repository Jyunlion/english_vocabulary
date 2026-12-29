import { beforeEach, expect, test } from 'vitest'
import type { Question } from '@/features/book/api'
import { keepAttempt, keptAttempt, missedQuestions, moveOn, optionsOf, pick, startAttempt, startedQuestions, undoPick } from './kept-questions'

const questions: Question[] = ['first', 'second'].map((name) => ({
  question: `What is the ${name} one?`,
  answer: `${name} right`,
  distractors: ['red', 'green', 'blue'].map((color) => `${name} ${color}`),
  paragraph: 1,
  explanation: '文章裡有說。',
}))

beforeEach(() => localStorage.clear())

test('every option is shown once and only the answer is right', () => {
  const [order] = startAttempt(questions).orders
  const options = optionsOf(questions[0], order)
  expect(options.map(({ text }) => text).sort()).toEqual(['first blue', 'first green', 'first red', 'first right'])
  expect(options.filter(({ isAnswer }) => isAnswer).map(({ text }) => text)).toEqual(['first right'])
})

test('an answered question stays on screen until moving on, and wrong ones are listed', () => {
  const answered = pick(startAttempt(questions), 2, 'a')
  expect(answered.current).toBe(0)
  const done = moveOn(pick(moveOn(answered), 0, 'b'))
  expect(done.current).toBe(2)
  expect(missedQuestions(done, questions)).toMatchObject([{ question: questions[0], chosen: 'first green' }])
})

test('undoing clears the current answer, or returns to the question before', () => {
  const opening = startAttempt(questions)
  const answered = pick(opening, 2, 'a')
  expect(undoPick(answered)).toEqual(opening)
  expect(undoPick(moveOn(answered))).toEqual(opening)
})

test('each reading keeps its own attempt, unless its questions changed in number', () => {
  const attempt = pick(startAttempt(questions), 1, 'a')
  keepAttempt(3, attempt)
  keepAttempt(4, startAttempt(questions))
  expect(keptAttempt(3, 2)).toEqual(attempt)
  expect(keptAttempt(3, 3)).toBeNull()
  expect(keptAttempt(5, 2)).toBeNull()
})

test('a second go at finished questions is not listed as unfinished', () => {
  keepAttempt(3, pick(startAttempt(questions), 0, 'a'))
  expect(startedQuestions()).toEqual([{ readingId: 3, left: 1 }])
  keepAttempt(3, pick({ ...startAttempt(questions), isAgain: true }, 0, 'b'))
  expect(startedQuestions()).toEqual([])
  expect(keptAttempt(3, 2)?.answers).toHaveLength(1)
})

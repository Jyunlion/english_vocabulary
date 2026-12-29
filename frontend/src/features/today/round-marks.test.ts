import { expect, test } from 'vitest'
import { roundMarks } from './round-marks'

function drawn(round: Parameters<typeof roundMarks>[0]) {
  return roundMarks(round)
    .map(({ isNew, isDone }) => (isDone ? '.' : isNew ? 'N' : 'r'))
    .join('')
}

test('new words sit between the reviews, and are asked again at the end', () => {
  expect(drawn({ done: 0, reviews: 25, newWords: 7, steps: 39 })).toBe('rrrrrrrrrrNNNrrrrrrrrrrNNNrrrrrNrrrrrrr')
})

test('new words left after the reviews follow each other', () => {
  expect(drawn({ done: 0, reviews: 2, newWords: 5, steps: 12 })).toBe('rrNNNNNrrrrr')
})

test('the steps done today come first', () => {
  expect(drawn({ done: 3, reviews: 2, newWords: 0, steps: 2 })).toBe('...rr')
})

import { afterEach, expect, test } from 'vitest'
import { minutesFor, recordStep, secondsPerStep } from './pace'

afterEach(() => localStorage.clear())

test('a round takes fifteen seconds a step before anything is known', () => {
  expect(minutesFor(50)).toBe(13)
  expect(minutesFor(1)).toBe(1)
})

test('the estimate follows how fast this person goes', () => {
  for (let i = 0; i < 200; i++) recordStep(20)
  expect(secondsPerStep()).toBeCloseTo(20, 0)
})

test('an interruption does not count', () => {
  recordStep(600)
  expect(secondsPerStep()).toBe(15)
})

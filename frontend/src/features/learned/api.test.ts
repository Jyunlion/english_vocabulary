import { expect, test } from 'vitest'
import { practiceForgottenLately, type ForgottenWord } from './api'

const forgottenLately = Array.from({ length: 20 }, () => ({}) as ForgottenWord)

test('a cut list of forgotten words tells how many there are', () => {
  expect(practiceForgottenLately({ forgottenLately, forgottenLatelyCount: 34 })).toBe('練習最常忘的 20 個')
  expect(practiceForgottenLately({ forgottenLately, forgottenLatelyCount: 20 })).toBe('練習這 20 個')
  expect(practiceForgottenLately({ forgottenLately })).toBe('練習這 20 個')
})

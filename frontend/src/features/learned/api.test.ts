import { expect, test } from 'vitest'
import { describeForgottenLately, type ForgottenWord } from './api'

const forgottenLately = Array.from({ length: 20 }, () => ({}) as ForgottenWord)

test('a cut list of forgotten words tells how many there are', () => {
  expect(describeForgottenLately({ forgottenLately, forgottenLatelyCount: 34 })).toContain('一共 34 個，先列忘過最多次和最近忘的 20 個')
  expect(describeForgottenLately({ forgottenLately, forgottenLatelyCount: 20 })).not.toContain('一共')
  expect(describeForgottenLately({ forgottenLately })).not.toContain('一共')
})

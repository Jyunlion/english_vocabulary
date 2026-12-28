import { expect, test } from 'vitest'
import { describePages } from './pages'

test('pages next to each other are named as one range', () => {
  expect(describePages([64])).toBe('第 64 頁')
  expect(describePages([62, 63, 64, 72])).toBe('第 62 到 64、72 頁')
  expect(describePages([10, 12])).toBe('第 10 到 12 頁')
})

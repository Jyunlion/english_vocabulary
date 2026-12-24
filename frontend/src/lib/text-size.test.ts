import { beforeEach, expect, test } from 'vitest'
import { applyTextSize, setTextSize, textSize } from './text-size'

beforeEach(() => {
  localStorage.clear()
  applyTextSize()
})

test('larger text is applied at once and kept for the next visit', () => {
  setTextSize('largest')
  expect(document.documentElement.style.fontSize).toBe('125%')
  document.documentElement.style.fontSize = ''
  applyTextSize()
  expect(document.documentElement.style.fontSize).toBe('125%')
  setTextSize('normal')
  expect(document.documentElement.style.fontSize).toBe('')
})

test('an unknown saved size is ignored', () => {
  localStorage.setItem('text-size', 'huge')
  expect(textSize()).toBe('normal')
})

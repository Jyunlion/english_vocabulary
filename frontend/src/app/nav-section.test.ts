import { expect, test } from 'vitest'
import { fromCalendar, fromLearned, fromToday } from '@/features/book/api'
import { navSection } from './nav-section'

test('every page is marked under the section it belongs to', () => {
  for (const page of ['/', '/import']) expect(navSection(page, null)).toBe('/')
  for (const page of ['/book', '/book/3', '/affixes', '/sentences', '/readings/3']) expect(navSection(page, null)).toBe('/book')
  expect(navSection('/learned', null)).toBe('/learned')
  expect(navSection('/calendar', null)).toBe('/calendar')
})

test('a story stays under the page it was opened from', () => {
  expect(navSection('/readings/3', fromToday)).toBe('/')
  expect(navSection('/readings/3', fromLearned)).toBe('/learned')
  expect(navSection('/readings/3', fromCalendar)).toBe('/calendar')
})

import { expect, test } from 'vitest'
import { fromToday } from '@/features/book/api'
import { navSection } from './nav-section'

test('every page is marked under the section it belongs to', () => {
  for (const page of ['/', '/learned', '/calendar', '/import']) expect(navSection(page, null)).toBe('/')
  for (const page of ['/book', '/book/3', '/affixes', '/sentences', '/readings/3']) expect(navSection(page, null)).toBe('/book')
})

test('a story opened from today stays under today', () => {
  expect(navSection('/readings/3', fromToday)).toBe('/')
})

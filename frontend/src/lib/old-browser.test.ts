import { afterEach, expect, test, vi } from 'vitest'
import { isOldBrowser } from './old-browser'

afterEach(() => vi.unstubAllGlobals())

test('a current browser is not old', () => {
  expect(isOldBrowser()).toBe(false)
})

test('a browser without lookbehind in patterns is old', () => {
  vi.stubGlobal('RegExp', () => {
    throw new SyntaxError('invalid group specifier name')
  })
  expect(isOldBrowser()).toBe(true)
})

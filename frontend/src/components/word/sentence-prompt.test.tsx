import { cleanup, render } from '@testing-library/react'
import { afterEach, expect, test } from 'vitest'
import { BlankedSentence } from './sentence-prompt'

afterEach(cleanup)

const textOf = (text: string, focus: string, showsFirstLetter = false) => render(<BlankedSentence example={{ text, focus: [focus], translation: '' }} showsFirstLetter={showsFirstLetter} />).container.textContent

test('the article before a blank does not tell how the word starts', () => {
  expect(textOf('It was an equitable split.', 'equitable')).toBe('It was a(n) \u00a0 split.')
  expect(textOf('A pliable branch bends.', 'pliable')).toBe('A(n) \u00a0 branch bends.')
  expect(textOf('Freedom is vital to an open city.', 'vital')).toBe('Freedom is \u00a0 to an open city.')
  expect(textOf('It was an equitable split.', 'equitable', true)).toBe('It was an e split.')
})

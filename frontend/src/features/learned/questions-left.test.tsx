import { render, screen } from '@testing-library/react'
import { expect, test } from 'vitest'
import { QuestionsLeft } from './questions-left'

const shown = () => [...document.querySelectorAll('[aria-hidden]:not(svg)')].map(({ textContent }) => textContent)

test('questions asked again add a figure without changing the text that shares a row with the progress bar', () => {
  const { rerender } = render(<QuestionsLeft left={9} askedAgain={0} total={20} />)
  expect(shown()).toEqual(['還剩 9 個'])
  expect(screen.getByText('9').style.minWidth).toBe('2ch')
  rerender(<QuestionsLeft left={9} askedAgain={3} total={20} />)
  expect(shown()).toEqual(['還剩 9 個', '3'])
  expect(screen.getByText('還剩 9 個，含再問 3 個')).toBeInTheDocument()
  rerender(<QuestionsLeft left={3} askedAgain={3} total={20} />)
  expect(shown()).toEqual(['還剩 3 個', '3'])
  expect(screen.getByText('再問 3 個')).toBeInTheDocument()
})

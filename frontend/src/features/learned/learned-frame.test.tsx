import { render, screen } from '@testing-library/react'
import { expect, test } from 'vitest'
import { keepTileCounts } from './kept-tiles'
import { LearnedFrame } from './learned-frame'

test('the frame has as many tiles as the last visit', () => {
  keepTileCounts({ again: 0, others: 7 })
  render(<LearnedFrame />)
  expect(screen.queryByText('再練一次')).not.toBeInTheDocument()
  expect(document.querySelectorAll('li')).toHaveLength(7)
})

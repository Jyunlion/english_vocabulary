import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { expect, test } from 'vitest'
import { RoundHeader } from './round-header'

test.each([
  ['復原', '復原上一次評分'],
  ['上一個', '上一個單字'],
] as const)('the name of the %s button starts with what it shows and leaves the key out', (undoLabel, name) => {
  render(<RoundHeader label="進度" done={1} total={2} remaining={null} undoLabel={undoLabel} onUndo={() => undefined} />, { wrapper: MemoryRouter })
  const undo = screen.getByRole('button', { name })
  expect(undo).not.toHaveAttribute('aria-label')
  expect(undo).toHaveAttribute('aria-keyshortcuts', 'Z')
})

test('the progress gets a row of its own on a narrow screen only while something is left', () => {
  const header = (remaining: string | null) => <RoundHeader label="進度" done={1} total={2} remaining={remaining} onUndo={null} holdsUndoPlace />
  const { container, rerender } = render(header('還剩 1 個'), { wrapper: MemoryRouter })
  expect(container.querySelector('[data-row-break]')).toBeInTheDocument()
  rerender(header(null))
  expect(container.querySelector('[data-row-break]')).not.toBeInTheDocument()
})

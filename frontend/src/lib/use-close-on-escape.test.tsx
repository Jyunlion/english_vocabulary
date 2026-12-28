import { render } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test, vi } from 'vitest'
import { useCloseOnEscape } from './use-close-on-escape'

function Panel({ onClose }: { onClose: () => void }) {
  useCloseOnEscape(onClose)
  return null
}

test('Escape closes only the panel opened last', async () => {
  const closeFirst = vi.fn()
  const closeLast = vi.fn()
  const { rerender } = render(<Panel key="first" onClose={closeFirst} />)
  rerender(<><Panel key="first" onClose={closeFirst} /><Panel key="last" onClose={closeLast} /></>)
  await userEvent.keyboard('{Escape}')
  expect(closeLast).toHaveBeenCalledOnce()
  expect(closeFirst).not.toHaveBeenCalled()
})

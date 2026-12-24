import { act, cleanup, render, screen, waitFor } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'
import { useCloseOnBack } from './use-close-on-back'

function Panel({ name, onClose }: { name: string; onClose: () => void }) {
  useCloseOnBack(onClose)
  return <p>{name}</p>
}

afterEach(cleanup)

const settled = () => act(() => new Promise((resolve) => setTimeout(resolve, 30)))

test('going back closes the open panel and stays on the page', async () => {
  window.history.pushState({ idx: 1 }, '', '/story')
  const close = vi.fn()
  const { rerender } = render(<Panel name="pen" onClose={close} />)
  const entries = window.history.length
  rerender(<Panel key="other" name="ink" onClose={close} />)
  await settled()
  expect(window.history.length).toBe(entries)
  window.history.back()
  await waitFor(() => expect(close).toHaveBeenCalledOnce())
  expect(window.location.pathname).toBe('/story')
  expect(screen.getByText('ink')).toBeInTheDocument()
})

test('a panel closed on screen leaves nothing to go back through', async () => {
  window.history.pushState({ idx: 2 }, '', '/before')
  window.history.pushState({ idx: 3 }, '', '/story')
  const { unmount } = render(<Panel name="pen" onClose={() => undefined} />)
  unmount()
  await waitFor(() => expect(window.history.state).toEqual({ idx: 3 }))
  window.history.back()
  await waitFor(() => expect(window.location.pathname).toBe('/before'))
})

import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, expect, test, vi } from 'vitest'
import type { Paragraph } from './api'
import { usePassageLookup } from './use-passage-lookup'

vi.mock('@/lib/glosses', async (original) => ({ ...(await original<object>()), useGlosses: () => ({ lamp: '檯燈' }) }))
vi.mock('@/components/word/word-gloss', () => ({ WordGloss: ({ passage }: { passage: Paragraph }) => <output>{passage.text}</output> }))

afterEach(cleanup)

test('a word looked up in a part of a paragraph is explained with the whole paragraph', async () => {
  const paragraph = { text: 'Dear Ben, The lamp is ready.', translation: '班恩你好，檯燈好了。', focus: [] } as Paragraph
  function Part() {
    const [withLookup, panel] = usePassageLookup()
    return (
      <>
        <p>{withLookup(paragraph, 'The lamp is ready.')}</p>
        {panel}
      </>
    )
  }
  render(<Part />)
  expect(document.body).toHaveTextContent(/^The lamp is ready\.$/)
  await userEvent.click(screen.getByText('lamp'))
  expect(screen.getByRole('status')).toHaveTextContent('Dear Ben, The lamp is ready.')
})

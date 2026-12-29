import { render } from '@testing-library/react'
import { expect, test } from 'vitest'
import type { WordPart } from '@/lib/book'
import { WordParts } from './word-parts'

const part = (form: string): WordPart => ({ form, meaning: form, kind: 'root' })

test('parts that blend together are shown with the whole word', () => {
  const { container } = render(<WordParts parts={[part('ante'), part('cess'), part('tor')]} headword="ancestor" />)
  expect(container).toHaveTextContent('ante + cessancestor')
})

test('a changed prefix still says what it became', () => {
  const { container } = render(<WordParts parts={[part('ad'), part('cept')]} headword="accept" />)
  expect(container).toHaveTextContent('adac')
})

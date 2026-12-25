import { render } from '@testing-library/react'
import { expect, test } from 'vitest'
import type { WordPart } from '@/lib/book'
import { WordParts } from './word-parts'

const part = (form: string): WordPart => ({ form, meaning: form, kind: 'root' })

test('parts that blend together are explained in one sentence with the whole word', () => {
  const { container } = render(<WordParts parts={[part('ante'), part('cess'), part('tor')]} headword="ancestor" />)
  expect(container).toHaveTextContent('ante、cess 接在一起後，拼法跟著變了，整個寫成 ancestor。')
})

test('a changed prefix still says what it became', () => {
  const { container } = render(<WordParts parts={[part('ad'), part('cept')]} headword="accept" />)
  expect(container).toHaveTextContent('ad 是原本的拼法，放進這個單字後寫成 ac。')
})

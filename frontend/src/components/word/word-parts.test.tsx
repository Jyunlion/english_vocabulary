import { render, screen } from '@testing-library/react'
import { expect, test } from 'vitest'
import { word } from '@/app/app-test-kit'
import type { WordPart } from '@/lib/book'
import { PartsPrompt } from './parts-prompt'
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

const lamp: WordPart = { form: 'lamp', meaning: 'light', translation: '其實是「湖」', kind: 'root' }
const lampOrigin = '書上把 lamp 拆成「燈」，這裡其實是「湖」：住在湖邊的，就是安靜的。'

test('the real meaning is the only one next to the part, and the reading of the book is marked below', () => {
  const { container } = render(<WordParts parts={[lamp, part('ous')]} headword="lampous" origin={lampOrigin} />)
  expect(screen.getByRole('list', { name: '構詞' })).toHaveTextContent('lamp湖ous')
  expect(screen.getByRole('img', { name: '書上寫的' }).parentElement).toHaveTextContent('lamplight 燈')
  expect(container).toHaveTextContent('住在湖邊的，就是安靜的。')
  expect(container).not.toHaveTextContent('其實是')
})

test('a word the book reads like everyone else has no second reading', () => {
  render(<WordParts parts={[part('lamp'), part('ous')]} headword="lampous" origin="像燈一樣的。" />)
  expect(screen.getByText('像燈一樣的。')).toBeInTheDocument()
  expect(screen.queryByRole('img', { name: '書上寫的' })).not.toBeInTheDocument()
})

test('a folded story leaves both readings in place', () => {
  render(<WordParts parts={[lamp]} headword="lamp" origin={lampOrigin} foldsStory />)
  expect(screen.queryByText('住在湖邊的，就是安靜的。')).not.toBeInTheDocument()
  expect(screen.getByRole('img', { name: '書上寫的' })).toBeInTheDocument()
})

test('the clues for a word give the real meaning first and never the letters', () => {
  render(<PartsPrompt word={{ ...word, headword: 'lampous', parts: [lamp], origin: lampOrigin }} />)
  expect(screen.getByRole('list', { name: '構詞的意思' })).toHaveTextContent('湖light 燈')
  expect(screen.queryByText('lamp')).not.toBeInTheDocument()
})

test('the ending known from other words stands out, and is read as one piece', () => {
  render(<WordParts parts={[part('nat'), { form: 'uralize', meaning: '動詞字尾', kind: 'suffix' }]} headword="naturalize" />)
  expect(screen.getByText('ural')).toHaveClass('font-normal')
  expect(screen.getByText('uralize')).toHaveClass('sr-only')
  expect(screen.getByText('ural').parentElement).toHaveAttribute('aria-hidden', 'true')
})

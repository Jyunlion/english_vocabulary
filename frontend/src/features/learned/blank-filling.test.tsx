import { cleanup, render, screen, within } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'
import { sheetsOf } from '@/features/book/genre'
import type { Gap, Reading } from '@/features/book/api'
import { BlankFilling } from './blank-filling'
import { piecesOf } from './gaps'

afterEach(cleanup)

function openPassage(translation: string, texts: string[], gaps: Pick<Gap, 'paragraph' | 'answer'>[]) {
  Element.prototype.scrollIntoView = vi.fn<typeof Element.prototype.scrollIntoView>()
  const paragraphs = texts.map((text) => ({ text, translation: '', focus: [] })) satisfies Reading['paragraphs']
  render(
    <BlankFilling
      title="段落填空"
      sheets={sheetsOf({ translation, own: false, paragraphs })}
      paragraphs={piecesOf(paragraphs, gaps.map((gap) => ({ ...gap, distractors: [], explanation: '' })))}
      answers={gaps.map(() => null)}
      optionsOf={() => []}
      onChanged={() => gaps.map(() => null)}
      onChecked={() => undefined}
    />,
  )
}

test('the article before a blank does not give the answer away', () => {
  openPassage('貓頭鷹', ['An owl made an effort to land on a roof.'], [{ paragraph: 1, answer: 'effort' }])
  expect(document.body).toHaveTextContent('An owl made a(n) 1 to land on a roof.')
})

test('a letter keeps its envelope, greeting and signature around the blanks', () => {
  openPassage('借傘（信）', ['Dear Ms. Reed,', 'Please bring the umbrella back on Friday.', 'Best regards, Tom Hill'], [{ paragraph: 2, answer: 'back' }])
  expect(screen.getByText('From').parentElement).toHaveTextContent('Tom Hill')
  expect(screen.getByText('To').parentElement).toHaveTextContent('Ms. Reed')
  expect(screen.getByRole('button', { name: '1，還沒填的格子' }).closest('p')).toHaveTextContent('Please bring the umbrella 1 on Friday.')
  expect(screen.getByText('Tom Hill', { selector: '.font-bold > span' })).toBeInTheDocument()
})

test('the envelope leaves out a name that is a blank in the letter', () => {
  openPassage('借傘（信）', ['Dear Ms. Reed,', 'Please bring the umbrella back on Friday.', 'Best regards, Tom Hill'], [{ paragraph: 3, answer: 'Hill' }])
  expect(screen.queryByText('From')).not.toBeInTheDocument()
  expect(screen.getByText('To')).toBeInTheDocument()
  expect(document.body).not.toHaveTextContent('Hill')
  expect(screen.getByRole('button', { name: '1，還沒填的格子' })).toBeInTheDocument()
})

test('a dialogue shows who says the line with the blank', () => {
  openPassage('櫃台對話（對話）', ['Mia (9:00): Is the lamp ready?', 'Ben (9:01): It will be ready at noon.', 'Mia (9:02): Thanks.'], [{ paragraph: 2, answer: 'at' }])
  const line = screen.getByText('Ben', { selector: 'span' }).closest('p')!.parentElement!
  expect(within(line).getByText('9:01')).toBeInTheDocument()
  expect(within(line).getByRole('button', { name: '1，還沒填的格子' }).closest('p')).toHaveTextContent(/^It will be ready 1 noon\.$/)
})

test('a blank in the brackets after a speaker is a box and does not show its answer', () => {
  openPassage('櫃台對話（對話）', ['Mia (shop helper): Is the lamp ready?', 'Ben: It will be ready at noon.', 'Mia: Thanks.'], [{ paragraph: 1, answer: 'helper' }])
  expect(screen.getByRole('button', { name: '1，還沒填的格子' }).closest('p')).toHaveTextContent(/^Mia/)
  expect(document.body).not.toHaveTextContent('helper')
})

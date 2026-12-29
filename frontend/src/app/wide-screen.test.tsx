import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test } from 'vitest'
import { onWideScreen, open, replies, word } from './app-test-kit'

const learned = { status: 'learning', known: false, dueInDays: 3, affix: 're-', via: null }
const story = {
  id: 9,
  title: 'A Pen',
  translation: '一枝筆',
  page: 1,
  extra: true,
  own: false,
  finished: false,
  paragraphs: [{ text: 'Sue bought a refillable pen.', translation: '蘇買了一枝可再裝的筆。', focus: ['refillable'] }],
}

function offerStory() {
  replies['GET /api/readings/9'] = [{ status: 200, body: story }]
  replies['GET /api/words?q=refillable'] = [{ status: 200, body: { words: [{ ...word, ...learned }], similar: false } }]
}

function lookups() {
  return screen.queryAllByRole('region', { name: /^查「/ })
}

test('a tapped book word is explained in full beside the text, and Escape brings the column back', async () => {
  onWideScreen()
  offerStory()
  open('/readings/9')
  const tapped = await screen.findByRole('button', { name: 'refillable' })
  await userEvent.click(tapped)
  const lookup = await screen.findByRole('region', { name: '查「refillable」' })
  expect(await within(lookup).findByText(`[${word.pronunciations[0]}]`)).toBeInTheDocument()
  expect(lookup.querySelector('details')).toHaveAttribute('open')
  expect(lookup).not.toHaveClass('fixed')
  await userEvent.keyboard('{Escape}')
  expect(lookups()).toHaveLength(0)
  expect(tapped).toHaveFocus()
})

test('a word tapped inside an explanation takes its place, and closing goes back one step', async () => {
  onWideScreen()
  offerStory()
  open('/readings/9')
  await userEvent.click(await screen.findByRole('button', { name: 'refillable' }))
  const example = await within(await screen.findByRole('region', { name: '查「refillable」' })).findAllByText('pen', { selector: '.lookup' })
  await userEvent.click(example[0])
  const [below, above] = await waitFor(() => {
    expect(lookups()).toHaveLength(2)
    return lookups()
  })
  expect(above).toHaveAccessibleName('查「pen」')
  expect(above.parentElement).toBe(below.parentElement)
  await userEvent.click(within(above).getByRole('button', { name: '關閉' }))
  expect(lookups()).toEqual([below])
})

test('on a narrow screen a tapped word stays folded at the bottom', async () => {
  offerStory()
  open('/readings/9')
  await userEvent.click(await screen.findByRole('button', { name: 'refillable' }))
  const lookup = await screen.findByRole('region', { name: '查「refillable」' })
  await within(lookup).findByText('可重新裝填的', { selector: 'summary span' })
  expect(lookup).toHaveClass('fixed')
  expect(lookup.querySelector('details')).not.toHaveAttribute('open')
})

test('search results lead with the words and keep the stories after them', async () => {
  onWideScreen()
  const pens = { ...story, title: 'Two Refillable Pens' }
  replies['GET /api/readings'] = [{ status: 200, body: { readings: [pens] } }]
  replies['GET /api/words?q=refillable'] = [{ status: 200, body: { words: [{ ...word, ...learned }, { ...word, ...learned, id: 8, headword: 'refill' }], similar: false } }]
  open('/book?q=refillable')
  const count = await screen.findByText('找到 2 個單字。')
  const title = await screen.findByRole('link', { name: /Two Refillable Pens/ })
  expect(count.compareDocumentPosition(title)).toBe(Node.DOCUMENT_POSITION_FOLLOWING)
  expect(screen.getAllByText(/^refill(able)?$/, { selector: 'summary span' })).toHaveLength(2)
})

test('words found alone fill two columns, and a single one is already open', async () => {
  onWideScreen()
  replies['GET /api/words?q=refill'] = [{ status: 200, body: { words: [7, 8, 9].map((id) => ({ ...word, ...learned, id, headword: `refill${id}` })), similar: false } }]
  replies['GET /api/words?q=refillable'] = [{ status: 200, body: { words: [{ ...word, ...learned }], similar: false } }]
  open('/book?q=refill')
  await screen.findByText('找到 3 個單字。')
  const lists = ['refill7', 'refill8', 'refill9'].map((headword) => screen.getByText(headword, { selector: 'summary span' }).closest('ul'))
  expect(lists[1]).toBe(lists[0])
  expect(lists[2]).not.toBe(lists[0])
  await userEvent.type(screen.getByRole('searchbox'), 'able')
  await screen.findByText('找到 1 個單字。')
  expect(screen.getByText('refillable', { selector: 'summary span' }).closest('details')).toHaveAttribute('open')
})

test('a word opened from the side column takes the focus along and gives it back', async () => {
  onWideScreen()
  offerStory()
  replies['GET /api/readings/9/words'] = [{ status: 200, body: { words: [{ ...word, ...learned, forgottenLately: true }] } }]
  open('/readings/9')
  const forgotten = within(await screen.findByRole('region', { name: '這兩週忘過的' })).getByRole('button', { name: 'refillable' })
  await userEvent.click(forgotten)
  const lookup = await screen.findByRole('region', { name: '查「refillable」' })
  expect(lookup).toHaveFocus()
  await userEvent.keyboard('{Escape}')
  expect(forgotten).toHaveFocus()
})

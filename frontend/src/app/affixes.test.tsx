import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, expect, test, vi } from 'vitest'
import { onWideScreen, replies, open } from './app-test-kit'

const listed = [
  { affix: 'ab-', translation: '離開', learned: true, timesForgotten: 0 },
  { affix: 'aud', translation: '聽', learned: false, timesForgotten: 0 },
  { affix: 'port', translation: '帶', learned: true, timesForgotten: 5 },
].map((affix, index) => ({
  ...affix,
  variants: [`x${index}`],
  meaning: `idea${'abc'[index]}`,
  sectionId: index + 1,
  sample: { headword: `sample${index}`, parts: [], senses: [{ partOfSpeech: '名', meaning: `例字${index}` }] },
}))

beforeEach(() => {
  Element.prototype.scrollIntoView = vi.fn()
  replies['GET /api/affixes'] = [{ status: 200, body: { affixes: listed } }]
})

const letter = (name: string) => within(screen.getByRole('navigation', { name: '跳到字母' })).getByRole('button', { name })

test('a letter moves the reading position to its heading, and letters without a match cannot be pressed', async () => {
  open('/affixes')
  const heading = await screen.findByRole('heading', { name: 'P' })
  await userEvent.click(letter('P'))
  expect(heading).toHaveFocus()
  expect(letter('P')).toHaveAttribute('aria-current', 'location')
  await userEvent.selectOptions(screen.getByRole('combobox', { name: '顯示' }), '常忘記的')
  expect(letter('A')).toBeDisabled()
  expect(screen.getByText('忘過 5 次')).toBeInTheDocument()
  await userEvent.selectOptions(screen.getByRole('combobox', { name: '顯示' }), '全部')
  await userEvent.type(screen.getByRole('searchbox', { name: '找字首字根' }), '聽')
  expect(letter('P')).toBeDisabled()
  expect(letter('A')).toBeEnabled()
})

test('an affix opens in place with its example word and the way to its words', async () => {
  open('/affixes')
  const row = await screen.findByRole('button', { name: /^port/ })
  expect(row).toHaveTextContent('帶')
  expect(screen.queryByText('sample2')).not.toBeInTheDocument()
  await userEvent.click(row)
  expect(screen.getByText('sample2')).toBeInTheDocument()
  expect(screen.getByText('單字忘過 5 次')).toBeInTheDocument()
  expect(screen.getByRole('link', { name: '看這一組單字' })).toHaveAttribute('href', '/book/3')
  await userEvent.click(row)
  expect(screen.queryByText('sample2')).not.toBeInTheDocument()
})

test('covered meanings are shown one at a time', async () => {
  open('/affixes')
  await userEvent.click(await screen.findByRole('button', { name: '遮住意思' }))
  expect(screen.queryByText('聽')).not.toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: /^aud.*看意思/ }))
  expect(screen.getByText('聽')).toBeInTheDocument()
  expect(screen.queryByText('帶')).not.toBeInTheDocument()
  expect(screen.getByRole('button', { name: /^aud/ })).toHaveFocus()
  await userEvent.click(screen.getByRole('button', { name: '遮住意思', pressed: true }))
  expect(screen.getByText('帶')).toBeInTheDocument()
})

test('a wide screen lays the filters side by side, and only the practice keeps the main colour', async () => {
  onWideScreen()
  replies['GET /api/affixes'] = [{ status: 200, body: { affixes: listed.map((affix) => ({ ...affix, isWaiting: true })) } }]
  open('/affixes')
  const filters = within(await screen.findByRole('group', { name: '顯示' }))
  await userEvent.click(filters.getByRole('button', { name: '學過的' }))
  expect(filters.getByRole('button', { name: '學過的', pressed: true })).toHaveClass('font-bold')
  expect(letter('P')).toBeEnabled()
  expect(screen.queryByRole('button', { name: /^aud/ })).not.toBeInTheDocument()
  const dark = [...document.querySelectorAll('main button, main a')].filter((control) => control.classList.contains('bg-primary'))
  expect(dark.map((control) => control.textContent)).toEqual([expect.stringMatching(/^練習 \d+ 個$/)])
})

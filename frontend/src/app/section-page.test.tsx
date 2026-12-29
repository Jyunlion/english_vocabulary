import { screen, within } from '@testing-library/react'
import { expect, test } from 'vitest'
import { replies, open, word } from './app-test-kit'

const learned = { status: 'learning', known: false, dueInDays: 7, audio: '/audio/refillable.mp3', related: [{ relation: 'derivative', term: 'refiller', partOfSpeech: '名', meaning: '補充的人' }] }

function showSection(words: object[]) {
  replies['GET /api/sections/1'] = [{ status: 200, body: { id: 1, part: 1, group: '表示「再」的字首', affix: 're-', variants: ['red-'], meaning: 'again', words } }]
  replies['GET /api/affixes'] = [
    { status: 200, body: { affixes: [{ affix: 're-', translation: '再', variants: ['red-'], meaning: 'again', sectionId: 1, learned: true, timesForgotten: 0, sample: { headword: 'rebuild', parts: [], senses: [{ partOfSpeech: '動', meaning: '重建' }] } }] } },
  ]
  open('/book/1')
}

test('the affix leads with its meaning and example, and one group holds the ways to practise', async () => {
  showSection([{ ...word, ...learned }])
  const banner = (await screen.findByRole('heading', { level: 1, name: 're-' })).parentElement!
  expect(banner).toHaveTextContent('再')
  expect(banner).toHaveTextContent('red-')
  expect(banner).toHaveTextContent('rebuild')
  const ways = within(screen.getByRole('group', { name: '練習這一組' })).getAllByRole('link')
  expect(ways.map((link) => [link.textContent, link.getAttribute('href')])).toEqual([
    ['練習學過的 1 個', '/book/1/practice'],
    ['連續播放', '/book/1/listen'],
    ['練衍生字和同義字 1 個', '/book/1/related/practice'],
  ])
})

test('a section without learned words shows no practice', async () => {
  showSection([{ ...word, status: 'new', known: false, dueInDays: null }])
  expect(await screen.findByText('還沒學')).toBeInTheDocument()
  expect(screen.queryByRole('group', { name: '練習這一組' })).not.toBeInTheDocument()
})

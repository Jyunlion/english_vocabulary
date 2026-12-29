import { expect, test } from 'vitest'
import { articleFrom, withPasted, withShared } from './article-draft'

const shared = (text: string, title = '') => articleFrom({ title, text, url: '' })

test('the link and quotation marks a browser adds to shared text are left out', () => {
  expect(shared('"The clock tower stopped."\n https://example.com/clock#:~:text=The', 'Clock news')).toEqual({ title: 'Clock news', text: 'The clock tower stopped.' })
})

test('sharing only a page gives no text', () => {
  expect(shared('https://example.com/clock', 'Clock news').text).toBe('')
  expect(shared('Clock news https://example.com/clock', 'Clock news').text).toBe('')
})

test('shared text is added after an article that was not saved', () => {
  expect(withShared({ title: 'Mine', text: 'First part.\n' }, { title: 'Clock news', text: 'Second part.' })).toEqual({ title: 'Mine', text: 'First part.\n\nSecond part.' })
  expect(withShared({ title: '', text: '' }, { title: 'Clock news', text: 'Only part.' })).toEqual({ title: 'Clock news', text: 'Only part.' })
})

test('the heading above a pasted article becomes its title', () => {
  const empty = { title: '', text: '' }
  expect(withPasted(empty, 'A Quiet Harbour\r\n\r\nThe boats stayed in.\n\nNobody minded.')).toEqual({ title: 'A Quiet Harbour', text: 'The boats stayed in.\n\nNobody minded.' })
  expect(withPasted({ title: 'Mine', text: '' }, 'A Quiet Harbour\n\nThe boats stayed in.')).toEqual({ title: 'Mine', text: 'A Quiet Harbour\n\nThe boats stayed in.' })
  for (const text of ['Dear Ms. Chen\n\nThank you.', 'The boats stayed in.\n\nNobody minded.', 'The boats stayed\nin the harbour.', 'From: Ann\n\nHello.', 'A Quiet Harbour']) expect(withPasted(empty, text)).toEqual({ title: '', text })
})

import { expect, test } from 'vitest'
import { splitWordOf } from './split-words'

const words = ['report', 'reporter', 'decide', 'century'].map((headword) => ({ headword, parts: [], origin: '' }))

test('a word in a text is matched to the form that is split', () => {
  const headwordOf = (text: string) => splitWordOf(words, text)?.headword
  expect(['Reports', 'reporters', 'decided', 'centuries', 'reporter’s'].map(headwordOf)).toEqual(['report', 'reporter', 'decide', 'century', 'reporter'])
  expect(headwordOf('port')).toBeUndefined()
})

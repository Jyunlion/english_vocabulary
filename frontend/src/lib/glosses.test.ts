import { expect, test } from 'vitest'
import { meaningOf } from './glosses'

const glosses = { harbor: '港口', carry: '攜帶', stop: '停止', bake: '烘焙' }

test('changed forms share the meaning of their word', () => {
  expect(['Harbors', 'carried', 'stopped', 'baking'].map((word) => meaningOf(glosses, word))).toEqual(['港口', '攜帶', '停止', '烘焙'])
})

test('unknown words have no meaning', () => {
  expect(meaningOf(glosses, 'lantern')).toBeNull()
  expect(meaningOf(glosses, 'constructor')).toBeNull()
  expect(meaningOf(glosses, '')).toBeNull()
})

test('shortened forms share the meaning of their word', () => {
  const short = { will: '會', do: '做', harbor: '港口' }
  expect(["won't", 'don’t', "harbor's"].map((word) => meaningOf(short, word))).toEqual(['會', '做', '港口'])
})

import { expect, test } from 'vitest'
import { groupRelated } from './book'

test('meanings of the same related term are shown together', () => {
  const groups = groupRelated([
    { relation: 'derivative', term: 'refill', partOfSpeech: '動', meaning: '重新裝滿' },
    { relation: 'derivative', term: 'refill', partOfSpeech: '名', meaning: '補充包' },
    { relation: 'antonym', term: 'disposable', partOfSpeech: '形', meaning: '拋棄式的' },
  ])
  expect(groups.map(({ term, senses }) => [term, senses.length])).toEqual([
    ['refill', 2],
    ['disposable', 1],
  ])
})

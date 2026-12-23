import { expect, test } from 'vitest'
import { groupRelated, shortMeaning } from './book'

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

test('a short meaning drops repeats, notes about the book and everything after two', () => {
  expect(shortMeaning([{ meaning: '港口；港灣' }, { meaning: '港口' }, { meaning: '庇護' }])).toBe('港口；港灣')
  expect(shortMeaning([{ meaning: '燈（書上印的是「火」）' }])).toBe('燈')
})

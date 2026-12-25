import { expect, test } from 'vitest'
import { allMeanings, groupRelated, shortMeaning, splitTrailingMarks, withoutRepeats, withoutSpellings } from './book'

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

test('an option does not give away its spelling', () => {
  expect(withoutSpellings('氣氛，周圍環境（或拼作 ambiance）')).toBe('氣氛，周圍環境')
  expect(withoutSpellings('三重奏（唱）')).toBe('三重奏（唱）')
  expect(withoutSpellings('（half 的複數）')).toBe('（half 的複數）')
})

test('a short meaning drops repeats, notes about the book and everything after two', () => {
  expect(shortMeaning([{ meaning: '港口；港灣' }, { meaning: '港口' }, { meaning: '庇護' }])).toBe('港口；港灣')
  expect(shortMeaning([{ meaning: '燈（書上印的是「火」）' }])).toBe('燈')
})

test('marks right after a word are kept with it, not a quote that opens the next one', () => {
  expect(splitTrailingMarks('." She left.')).toEqual({ marks: '."', rest: ' She left.' })
  expect(splitTrailingMarks(' "Stay," he said.')).toEqual({ marks: '', rest: ' "Stay," he said.' })
})

test('a meaning given in two chapters is shown once', () => {
  expect(withoutRepeats('保留；保留，保持')).toBe('保留、保持')
})

test('a meaning shared by several senses is said once', () => {
  expect(allMeanings([{ meaning: '遇見；碰到' }, { meaning: '碰到' }])).toBe('遇見；碰到')
})

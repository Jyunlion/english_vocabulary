import { expect, test } from 'vitest'
import { byFirstLetter, matchingAffixes } from './affixes'
import type { ListedAffix } from './api'

function affix(spelling: string, variants: string[], meaning: string, headword: string, translation: string, sampleMeaning: string): ListedAffix {
  return { affix: spelling, variants, meaning, translation, sectionId: null, learned: false, sample: { headword, parts: [], senses: [{ partOfSpeech: '名', meaning: sampleMeaning }] } }
}

const affixes = [
  affix('ab-', ['abs-'], 'away', 'absence', '離開', '缺席'),
  affix('aud', [], 'hear', 'audio', '聽', '聲音'),
  affix('bi-', [], 'two', 'bicycle', '二', '單車'),
]

function found(text: string) {
  return matchingAffixes(affixes, text).map((match) => match.affix)
}

test('affixes are found by spelling, meaning or the sample word', () => {
  expect(found('ABS-')).toEqual(['ab-'])
  expect(found('hear')).toEqual(['aud'])
  expect(found('聽')).toEqual(['aud'])
  expect(found('單車')).toEqual(['bi-'])
  expect(found('bicycle')).toEqual(['bi-'])
  expect(found(' ')).toHaveLength(3)
  expect(found('zz')).toEqual([])
})

test('affixes are grouped by their first letter', () => {
  expect(byFirstLetter(affixes).map(({ letter, affixes: group }) => [letter, group.length])).toEqual([
    ['A', 2],
    ['B', 1],
  ])
})

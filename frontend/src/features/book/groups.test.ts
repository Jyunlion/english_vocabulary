import { expect, test } from 'vitest'
import type { SectionProgress } from './api'
import { currentGroup, groupParts, groupSections, matchingGroups, matchingSections, tileLabel } from './groups'

function section(part: number, group: string, wordCount: number, learnedCount: number) {
  return { part, group, wordCount, learnedCount } as SectionProgress
}

test('sections are grouped in book order and the first unfinished group is the current one', () => {
  const groups = groupSections([section(1, '甲', 3, 3), section(1, '甲', 2, 2), section(1, '乙', 4, 1), section(2, '乙', 5, 0)])
  expect(groups.map(({ part, title, wordCount, learnedCount }) => [part, title, wordCount, learnedCount])).toEqual([
    [1, '甲', 5, 5],
    [1, '乙', 4, 1],
    [2, '乙', 5, 0],
  ])
  expect(currentGroup(groups)).toBe(groups[1])
})

test('a group with only postponed words left is not the current one until nothing else is new', () => {
  const postponed = { ...section(1, '甲', 3, 2), laterCount: 1 }
  const learning = groupSections([postponed, section(1, '乙', 4, 1)])
  expect(currentGroup(learning)).toBe(learning[1])
  const rest = groupSections([postponed, section(1, '乙', 4, 4)])
  expect(currentGroup(rest)).toBe(rest[0])
})

test('a tile keeps only the meaning of its group, and the part names the kind they share', () => {
  expect(tileLabel('表示「高」與「低」的字首②')).toEqual({ name: '高與低②', kind: '字首' })
  expect(tileLabel('其他字彙')).toEqual({ name: '其他字彙', kind: '' })
  const parts = groupParts(groupSections([section(1, '表示「高」的字首', 3, 3), section(1, '其他字彙', 2, 1), section(2, '表示「高」的字首', 1, 0), section(2, '表示「升」的字根', 4, 0)]))
  expect(parts.map(({ part, kind, groups, wordCount, learnedCount }) => [part, kind, groups.length, wordCount, learnedCount])).toEqual([
    [1, '字首', 2, 5, 4],
    [2, '', 2, 5, 0],
  ])
})

test('groups are found by the meaning named in their title', () => {
  const sections = [section(1, '表示「高」的字首', 3, 3), section(3, '表示「高」與「低」的字首', 2, 2), section(2, '表示「升高」的字根', 4, 1)]
  expect(matchingGroups(sections, '高').map(({ part }) => part)).toEqual([1, 3])
  expect(matchingGroups(sections, '')).toEqual([])
})

test('sections are found by spelling, variant or a word of the meaning', () => {
  const sections = [
    { id: 1, affix: 'mob', variants: ['mot'], meaning: 'to shift' },
    { id: 2, affix: 'mut-', variants: [], meaning: 'change, shift' },
    { id: 3, affix: 'port', variants: [], meaning: 'shifty' },
  ] as unknown as SectionProgress[]
  const found = (text: string) => matchingSections(sections, text).map(({ id }) => id)
  expect(found('Mot')).toEqual([1])
  expect(found('mut')).toEqual([2])
  expect(found('shift')).toEqual([1, 2])
  expect(found('to')).toEqual([])
  expect(found('-')).toEqual([])
  expect(matchingSections(sections, '改變', { 'mut-': '改變，移動' }).map(({ id }) => id)).toEqual([2])
})

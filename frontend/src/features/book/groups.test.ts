import { expect, test } from 'vitest'
import type { SectionProgress } from './api'
import { currentGroup, groupSections } from './groups'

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

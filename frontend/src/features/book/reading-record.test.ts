import { beforeEach, expect, test } from 'vitest'
import type { ReadingTitle } from './api'
import { describeReadingSpeed, describeReadingTime, detailsOf, finishedIn, latestFirst, wordsIn } from './reading-record'

beforeEach(() => localStorage.setItem('time-zone', 'Asia/Taipei'))

function story(id: number, finishedAt: string | null, readSeconds: number | null = null): ReadingTitle {
  return { id, title: `S${id}`, translation: '', page: 1, extra: true, own: false, finished: finishedAt !== null, wordCount: 204, finishedAt, readSeconds }
}

test('stories are found by the day they were read, which begins at four', () => {
  const stories = [story(1, '2026-12-27T19:59:00Z'), story(2, '2026-12-27T20:01:00Z'), story(3, '2026-12-28T02:00:00Z'), story(4, null)]
  expect(finishedIn(stories, '2026-12-28').map(({ id }) => id)).toEqual([2, 3])
  expect(finishedIn(stories, '2026-12').map(({ id }) => id)).toEqual([1, 2, 3])
  expect(latestFirst(stories.slice(0, 3)).map(({ id }) => id)).toEqual([3, 2, 1])
  expect(wordsIn(stories.slice(0, 3))).toBe(610)
})

test('the length of a text is told with its exercises', () => {
  expect(detailsOf(story(1, null), '閱讀測驗 3 題')).toBe('約 200 字，有閱讀測驗 3 題')
  expect(detailsOf(story(1, null), '')).toBe('約 200 字')
  expect(detailsOf({ ...story(1, null), wordCount: undefined }, '')).toBe('')
  expect(describeReadingTime(story(1, '2026-12-28T02:00:00Z', 170))).toBe('約 200 字，讀了大約 3 分鐘，每分鐘約 72 字。')
  expect(describeReadingTime(story(1, '2026-12-28T02:00:00Z'))).toBeNull()
})

test('reading speed waits for five timed stories, then is compared with the ones before', () => {
  const timed = (count: number, seconds: (index: number) => number) => Array.from({ length: count }, (_, index) => story(index, `2026-12-${String(index + 1).padStart(2, '0')}T02:00:00Z`, seconds(index)))
  expect(describeReadingSpeed(timed(4, () => 204))).toBeNull()
  expect(describeReadingSpeed(timed(5, () => 204))).toBe('最近 5 篇每分鐘約讀 60 字。查單字的時間也算在內。')
  expect(describeReadingSpeed(timed(16, (index) => (index < 6 ? 306 : 204)))).toBe('最近 10 篇每分鐘約讀 60 字，再前 6 篇約 40 字。查單字的時間也算在內。')
})

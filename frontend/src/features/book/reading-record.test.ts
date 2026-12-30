import { beforeEach, expect, test } from 'vitest'
import type { ReadingTitle } from './api'
import { readingFigures, readingSpeed, describeReadingTime, detailsOf, finishedIn, latestFirst, wordsIn } from './reading-record'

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
  expect(readingSpeed(timed(4, () => 204))).toBeNull()
  expect(readingSpeed(timed(5, () => 204))).toEqual({ now: 60 })
  expect(readingSpeed(timed(16, (index) => (index < 6 ? 306 : 204)))).toEqual({ now: 60, before: 40 })
})

test('the words, the time and the speed after a story belong together', () => {
  const read = (wordCount: number, readSeconds: number) => readingFigures({ wordCount, readSeconds }).map(({ count, name }) => `${count} ${name}`)
  expect(read(170, 39)).toEqual(['170 字', '39 秒', '262 字／分鐘'])
  expect(read(200, 89)).toEqual(['200 字', '89 秒', '135 字／分鐘'])
  expect(read(200, 150)).toEqual(['200 字', '2.5 分鐘', '80 字／分鐘'])
  expect(read(300, 185)).toEqual(['300 字', '3 分鐘', '97 字／分鐘'])
  expect(describeReadingTime({ wordCount: 170, readSeconds: 39 })).toBe('約 170 字，讀了大約 39 秒，每分鐘約 262 字。')
})

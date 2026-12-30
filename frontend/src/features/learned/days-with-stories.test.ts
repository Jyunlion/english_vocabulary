import { expect, test } from 'vitest'
import type { ReadingTitle } from '@/features/book/api'
import { finishedIn } from '@/features/book/reading-record'
import { daysWithStories } from './days-with-stories'

function story(id: number, finishedAt: string | null): ReadingTitle {
  return { id, title: `Story ${id}`, translation: '故事', page: 1, extra: true, own: false, finished: finishedAt !== null, finishedAt }
}

const readings = [story(1, '2026-03-08T02:00:00Z'), story(2, '2026-03-08T03:00:00Z'), story(3, '2026-03-10T02:00:00Z'), story(4, null)]
const days = [
  { date: '2026-03-07', learned: 0, reviewed: 0, read: 1 },
  { date: '2026-03-08', learned: 3, reviewed: 0, read: 1 },
]

test('every day counts exactly the stories it lists', () => {
  localStorage.setItem('time-zone', 'Asia/Taipei')
  const counted = daysWithStories(days, readings)
  expect(counted.map(({ date, read }) => [date, read])).toEqual([['2026-03-07', 0], ['2026-03-08', 2], ['2026-03-10', 1]])
  for (const { date, read } of counted) expect(finishedIn(readings, date)).toHaveLength(read!)
})

test('the days stay as recorded while the stories are not there', () => {
  expect(daysWithStories(days, undefined)).toBe(days)
})

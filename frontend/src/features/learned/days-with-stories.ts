import type { ReadingTitle } from '@/features/book/api'
import { finishedDay } from '@/features/book/reading-record'
import type { StudiedDay } from './api'

export function daysWithStories(days: StudiedDay[], readings: ReadingTitle[] | undefined): StudiedDay[] {
  if (!readings) return days
  const read = new Map<string, number>()
  for (const date of readings.filter(({ finished }) => finished).map(finishedDay)) {
    if (date) read.set(date, (read.get(date) ?? 0) + 1)
  }
  const known = new Set(days.map(({ date }) => date))
  const added = [...read.keys()].filter((date) => !known.has(date)).map((date) => ({ date, learned: 0, reviewed: 0 }))
  return [...days, ...added].map((day) => ({ ...day, read: read.get(day.date) ?? 0 })).toSorted((a, b) => a.date.localeCompare(b.date))
}

import { fromCalendar, fromLearned, fromStudy, fromToday } from '@/features/book/api'

export type NavPath = '/' | '/book' | '/learned' | '/calendar'

const ownPages: Record<string, NavPath> = { '/': '/', '/import': '/', '/learned': '/learned', '/calendar': '/calendar' }
const origins: [unknown, NavPath][] = [
  [fromToday.from, '/'],
  [fromStudy.from, '/'],
  [fromLearned.from, '/learned'],
  [fromCalendar.from, '/calendar'],
]

export function navSection(pathname: string, state: unknown): NavPath {
  const origin = (state as { from?: unknown } | null)?.from
  return ownPages[pathname] ?? origins.find(([from]) => from === origin)?.[1] ?? '/book'
}

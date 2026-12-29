import { fromLearned, fromStudy, fromToday } from '@/features/book/api'

const underToday = ['/learned', '/calendar', '/import']
const originsUnderToday: unknown[] = [fromLearned.from, fromStudy.from, fromToday.from]

export function navSection(pathname: string, state: unknown) {
  if (pathname === '/' || underToday.includes(pathname)) return '/'
  const origin = (state as { from?: unknown } | null)?.from
  return originsUnderToday.includes(origin) ? '/' : '/book'
}

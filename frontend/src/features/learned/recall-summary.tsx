import { ChevronDown } from 'lucide-react'
import type { Learned } from './api'
import { dayLabel } from './day-label'

const enoughReviews = 20
const lowShare = 0.8

export function RecallShare({ reviewed, remembered }: Learned['recall']) {
  if (reviewed < enoughReviews) return null
  const share = remembered / reviewed
  return (
    <section className="mb-8 bg-field px-5 py-6 sm:px-8">
      <h2 className="text-2xl font-bold">最近 30 天記得 {Math.round(share * 100)}%</h2>
      <p className="mt-2">
        複習 {reviewed} 次，第一次就想起來 {remembered} 次。
        {share < lowShare ? '忘得比較多，可以先把每天新單字調少。' : '照這個步調就可以。'}
      </p>
    </section>
  )
}

export function UpcomingReviews({ upcoming, today }: Pick<Learned, 'upcoming' | 'today'>) {
  const counts = upcoming.map(({ count }) => count)
  const busiest = Math.max(1, ...counts)
  return (
    <details className="group/fold border-b">
      <summary className="flex min-h-14 cursor-pointer list-none items-center gap-3 outline-none hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring/50">
        <h2 className="flex-1 text-lg group-open/fold:font-bold">接下來 7 天要複習</h2>
        <span className="text-muted-foreground">{counts.reduce((sum, count) => sum + count, 0)} 個</span>
        <ChevronDown aria-hidden className="size-5 shrink-0 group-open/fold:rotate-180" />
      </summary>
      <ul className="mb-3 ml-4 space-y-2">
        {upcoming.map(({ date, count }) => (
          <li key={date} className="grid grid-cols-[8.5em_1fr_auto] items-center gap-3">
            <span>{dayLabel(date, today)}</span>
            <progress aria-hidden className="book-progress" max={busiest} value={count} />
            <span className="min-w-[3em] text-right tabular-nums">{count} 個</span>
          </li>
        ))}
      </ul>
      <p className="mb-5 ml-4 text-muted-foreground">不含接下來新學的單字。</p>
    </details>
  )
}

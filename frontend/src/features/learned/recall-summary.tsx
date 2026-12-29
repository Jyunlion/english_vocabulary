import { ChevronDown } from 'lucide-react'
import { BarRow } from '@/components/bar-row'
import { Figures, type Figure } from '@/components/figures'
import { describeFirstWeek } from '@/lib/summary'
import type { Learned } from './api'
import { dayLabel } from './day-label'

const enoughReviews = 20

type RecallShareProps = Pick<Learned, 'recall' | 'recallBefore' | 'longRecall' | 'firmCount' | 'firstWeek'>

export function RecallShare({ recall, recallBefore, ...kept }: RecallShareProps) {
  if (recall.reviewed < enoughReviews) return null
  const now = percent(recall)
  const before = percent(recallBefore)
  const showsBefore = recallBefore.reviewed >= enoughReviews && now >= before
  const figures = keptFigures(kept)
  return (
    <section className="mb-8 bg-field px-5 py-6 sm:px-8">
      <h2 className="flex flex-wrap items-baseline justify-between gap-x-4 text-xl font-bold">
        最近 30 天記得 <span className="text-4xl leading-none tabular-nums">{now}%</span>
      </h2>
      <progress aria-hidden className="book-progress mt-3" max={100} value={now} />
      {showsBefore && (
        <div className="mt-1 text-muted-foreground">
          <progress aria-hidden className="book-progress h-1.5 opacity-60" max={100} value={before} />
          <p className="flex justify-between">
            再前 30 天 <span className="tabular-nums">{before}%</span>
          </p>
        </div>
      )}
      {figures.length > 0 && (
        <div className="mt-6">
          <Figures isSmall spoken={figures.map(spokenFigure).join('，')} figures={figures} />
        </div>
      )}
    </section>
  )
}

function keptFigures({ firmCount, longRecall, firstWeek }: Pick<RecallShareProps, 'firmCount' | 'longRecall' | 'firstWeek'>): Figure[] {
  return [
    ...(firmCount > 0 ? [{ count: firmCount, name: '記牢了' }] : []),
    ...(longRecall && longRecall.words > 0 ? [{ count: longRecall.words, name: '隔一個月還記得' }] : []),
    ...(firstWeek && describeFirstWeek(firstWeek) ? [{ count: firstWeek.remembered, of: firstWeek.reviewed, name: '第一週學的還記得' }] : []),
  ]
}

function spokenFigure({ name, count, of }: Figure) {
  return of === undefined ? `${name} ${count} 個` : `${name} ${of} 個裡的 ${count} 個`
}

function percent({ reviewed, remembered }: Learned['recall']) {
  return reviewed > 0 ? Math.round((remembered / reviewed) * 100) : 0
}

export function UpcomingReviews({ upcoming, today }: Pick<Learned, 'upcoming' | 'today'>) {
  const counts = upcoming.map(({ count }) => count)
  const busiest = Math.max(...counts)
  return (
    <details className="group/fold border-b">
      <summary className="flex min-h-14 cursor-pointer list-none items-center gap-3 outline-none hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring/50">
        <h2 className="flex-1 text-lg group-open/fold:font-bold">接下來 7 天要複習</h2>
        <span className="text-muted-foreground">{counts.reduce((sum, count) => sum + count, 0)} 個</span>
        <ChevronDown aria-hidden className="size-5 shrink-0 group-open/fold:rotate-180" />
      </summary>
      <ul className="mb-5 ml-4 space-y-2">
        {upcoming.map(({ date, count }) => (
          <li key={date}>
            <BarRow name={dayLabel(date, today)} value={count} max={busiest} figure={`${count} 個`} />
          </li>
        ))}
      </ul>
    </details>
  )
}

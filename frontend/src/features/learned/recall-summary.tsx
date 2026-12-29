import { ChevronDown } from 'lucide-react'
import { BarRow } from '@/components/bar-row'
import type { Figure } from '@/components/figures'
import { describeFirstWeek } from '@/lib/summary'
import type { Learned } from './api'
import { dayLabel } from './day-label'
import { rememberedShare } from './remembered-share'

type RecallShareProps = Pick<Learned, 'recall' | 'recallBefore' | 'longRecall' | 'firmCount' | 'firstWeek'>

export function RecallShare({ recall, recallBefore, ...kept }: RecallShareProps) {
  const now = rememberedShare(recall)
  if (now === null) return null
  const before = rememberedShare(recallBefore)
  const figures = keptFigures(kept)
  return (
    <section className="mb-8">
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3 lg:gap-y-6">
        <h2>
          <span className="block font-bold">最近 30 天記得</span>{' '}
          <span className="mt-1 block text-7xl lg:text-[9rem] leading-none font-bold tracking-tight tabular-nums">
            {now}
            <span className="text-4xl lg:text-6xl">%</span>
          </span>
        </h2>
        {figures.length > 0 && (
          <div className="grow lg:basis-full">
            <p className="sr-only">{figures.map(spokenFigure).join('，')}</p>
            <ul aria-hidden className="space-y-0.5 leading-snug lg:grid lg:grid-cols-3 lg:gap-x-3 lg:space-y-0">
              {figures.map(({ name, count, of }) => (
                <li key={name} className="grid grid-cols-[1fr_auto] items-baseline gap-x-2.5 lg:flex lg:flex-col-reverse lg:justify-end">
                  <span className="text-right text-muted-foreground lg:text-left">{name}</span>
                  <span className="text-right text-lg lg:text-2xl leading-snug font-bold tabular-nums">
                    {count.toLocaleString('en-US')}
                    {of !== undefined && <span className="text-base font-normal"> / {of.toLocaleString('en-US')}</span>}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
      <progress aria-hidden className="book-progress mt-4" max={100} value={now} />
      {before !== null && now >= before && (
        <div className="mt-1 text-muted-foreground">
          <progress aria-hidden className="book-progress h-1.5! opacity-60" max={100} value={before} />
          <p className="mt-0.5 flex justify-between text-sm">
            再前 30 天 <span className="tabular-nums">{before}%</span>
          </p>
        </div>
      )}
    </section>
  )
}

function keptFigures({ firmCount, longRecall, firstWeek }: Pick<RecallShareProps, 'firmCount' | 'longRecall' | 'firstWeek'>): Figure[] {
  return [
    ...(firmCount > 0 ? [{ count: firmCount, name: '記牢了' }] : []),
    ...(longRecall && longRecall.words > 0 ? [{ count: longRecall.words, name: '隔月還記得' }] : []),
    ...(firstWeek && describeFirstWeek(firstWeek) ? [{ count: firstWeek.remembered, of: firstWeek.reviewed, name: '第一週還記得' }] : []),
  ]
}

function spokenFigure({ name, count, of }: Figure) {
  return of === undefined ? `${name} ${count} 個` : `${name} ${of} 個裡的 ${count} 個`
}

export function UpcomingReviews({ upcoming, today }: Pick<Learned, 'upcoming' | 'today'>) {
  const counts = upcoming.map(({ count }) => count)
  const busiest = Math.max(...counts)
  return (
    <details className="group/fold border-y">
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

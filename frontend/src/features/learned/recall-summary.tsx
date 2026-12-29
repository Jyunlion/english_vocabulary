import { ChevronDown } from 'lucide-react'
import { BarRow } from '@/components/bar-row'
import type { Figure } from '@/components/figures'
import { StatRow } from '@/components/stat-row'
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
      <h2>
        <span className="sr-only">最近 30 天記得 {now}%</span>
        <span aria-hidden className="block text-7xl leading-none font-bold tracking-tight tabular-nums lg:text-[9rem]">
          {now}
          <span className="text-4xl lg:text-6xl">%</span>
        </span>
        <span aria-hidden className="mt-2 block font-bold">
          最近 30 天複習時記得
        </span>
      </h2>
      <progress aria-hidden className="book-progress mt-3" max={100} value={now} />
      {before !== null && now >= before && (
        <div className="mt-1 text-muted-foreground">
          <progress aria-hidden className="book-progress h-1.5! opacity-60" max={100} value={before} />
          <p className="mt-0.5 flex justify-between text-sm">
            再前 30 天 <span className="tabular-nums">{before}%</span>
          </p>
        </div>
      )}
      {figures.length > 0 && (
        <div className="mt-6">
          <h3 className="mb-3 font-bold">放久了還記得</h3>
          <StatRow spoken={figures.map(spokenFigure).join('，')} figures={figures} />
        </div>
      )}
    </section>
  )
}

function keptFigures({ firmCount, longRecall, firstWeek }: Pick<RecallShareProps, 'firmCount' | 'longRecall' | 'firstWeek'>): Figure[] {
  return [
    ...(firmCount > 0 ? [{ count: firmCount, name: '記牢了' }] : []),
    ...(longRecall && longRecall.words > 0 ? [{ count: longRecall.words, name: '隔 30 天以上' }] : []),
    ...(firstWeek && describeFirstWeek(firstWeek) ? [{ count: firstWeek.remembered, of: firstWeek.reviewed, name: '第一週學的' }] : []),
  ]
}

function spokenFigure({ name, count, of }: Figure) {
  return of === undefined ? `${name} ${count} 個` : `${name} ${of} 個裡的 ${count} 個`
}

export function UpcomingReviews({ upcoming, today }: Pick<Learned, 'upcoming' | 'today'>) {
  const counts = upcoming.map(({ count }) => count)
  const busiest = Math.max(...counts)
  return (
    <details className="group/fold border-y lg:border-t-0 lg:pb-1">
      <summary className="flex min-h-14 lg:min-h-11 cursor-pointer list-none items-center gap-3 outline-none hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring/50">
        <h2 className="flex-1 text-xl font-bold">接下來 7 天要複習</h2>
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

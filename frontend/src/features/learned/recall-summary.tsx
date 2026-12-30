import type { Ref } from 'react'
import { ChevronDown } from 'lucide-react'
import { BarRow } from '@/components/bar-row'
import { describeFirstWeek } from '@/lib/summary'
import type { Learned } from './api'
import { dayLabel } from './day-label'
import { FigureLine, RecordRow } from './record-row'
import { rememberedShare } from './remembered-share'

type RecallRowProps = Pick<Learned, 'recall' | 'recallBefore' | 'longRecall' | 'firstWeek'> & { startsOpen?: boolean; ref?: Ref<HTMLDetailsElement> }

export function RecallRow({ recall, recallBefore, longRecall, firstWeek, startsOpen, ref }: RecallRowProps) {
  const now = rememberedShare(recall)
  if (now === null) return null
  const before = rememberedShare(recallBefore)
  const longKept = longRecall?.words ?? 0
  return (
    <RecordRow name="recall" title="最近 30 天複習時記得" figure={`${now}%`} startsOpen={startsOpen} ref={ref}>
      <div className="space-y-1">
        <BarRow name="最近 30 天" value={now} max={100} figure={`${now}%`} />
        {before !== null && now >= before && (
          <div className="text-muted-foreground">
            <BarRow name="再前 30 天" value={before} max={100} figure={`${before}%`} />
          </div>
        )}
      </div>
      {longKept > 0 && <FigureLine name="一個月沒看還記得" figure={`${longKept.toLocaleString('en-US')} 個`} />}
      {firstWeek && describeFirstWeek(firstWeek) && <BarRow name="最早一週學的" value={firstWeek.remembered} max={firstWeek.reviewed} figure={`${firstWeek.remembered} / ${firstWeek.reviewed}`} />}
    </RecordRow>
  )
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

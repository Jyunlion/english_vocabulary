import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { ChevronDown } from 'lucide-react'
import { QueryState } from '@/components/query-state'
import { api } from '@/lib/api'
import { minutesFor } from '@/lib/pace'
import { finishDate, type Summary } from '@/lib/summary'
import { cn } from '@/lib/utils'

type Option = { count: number; days: number }
type FinishOptions = { newPerDay: Option[]; reviewsPerRound: Option[] }

const noticeableDays = 21

export function FinishComparison({ summary }: { summary: Summary }) {
  const { date, newPerDay, reviewsPerRound } = summary
  const [isOpen, setIsOpen] = useState(false)
  const options = useQuery({
    queryKey: ['summary', 'finish-options', newPerDay, reviewsPerRound],
    queryFn: () => api<FinishOptions>('/finish-options'),
    enabled: isOpen,
  })
  return (
    <details className="group/fold mt-3 border-y" onToggle={(event) => setIsOpen(event.currentTarget.open)}>
      <summary className="flex min-h-12 cursor-pointer list-none items-center gap-3 outline-none hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring/50">
        <span className="flex-1 group-open/fold:font-bold">比較不同個數多久學完</span>
        <ChevronDown aria-hidden className="size-5 shrink-0 group-open/fold:rotate-180" />
      </summary>
      {isOpen && (
        <div className="space-y-6 pt-2 pb-5">
          <QueryState query={options}>
            {(data) => (
              <>
                <Comparison title="每天新單字" options={data.newPerDay} chosen={newPerDay} date={date} minutes={(count) => minutesFor(reviewsPerRound + count * 2)} />
                {addingWordsHardlyHelps(data.newPerDay, newPerDay) && (
                  <p>每天學更多新單字，學完的時間也差不多，因為複習變多時，新單字會先減少。想早點學完，可以調多每輪複習。</p>
                )}
                {newPerDay > 0 && (
                  <Comparison title="每輪複習" options={data.reviewsPerRound} chosen={reviewsPerRound} date={date} minutes={(count) => minutesFor(count + newPerDay * 2)} />
                )}
              </>
            )}
          </QueryState>
          <p className="text-muted-foreground">以每天都做完一輪推算，分鐘是做滿一輪的時間。</p>
        </div>
      )}
    </details>
  )
}

function addingWordsHardlyHelps(options: Option[], chosen: number) {
  const more = options.filter(({ count }) => count >= chosen)
  const now = more.find(({ count }) => count === chosen)
  return now !== undefined && more.length > 1 && more.every(({ days }) => days > now.days - noticeableDays)
}

type ComparisonProps = { title: string; options: Option[]; chosen: number; date: string; minutes: (count: number) => number }

function Comparison({ title, options, chosen, date, minutes }: ComparisonProps) {
  return (
    <table className="w-full">
      <thead>
        <tr className="border-b text-left">
          <th className="py-2 font-bold">{title}</th>
          <th className="py-2 font-bold">學完</th>
          <th className="py-2 text-right font-bold">一輪</th>
        </tr>
      </thead>
      <tbody>
        {options.map(({ count, days }) => (
          <tr key={count} aria-current={count === chosen || undefined} className={cn('border-b last:border-b-0', count === chosen && 'bg-field font-bold')}>
            <td className="py-2 tabular-nums">{count} 個</td>
            <td className="py-2">{finishDate(date, days)}</td>
            <td className="py-2 text-right whitespace-nowrap tabular-nums">{minutes(count)} 分鐘</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

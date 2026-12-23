import { useState } from 'react'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { ChevronDown } from 'lucide-react'
import { QueryState } from '@/components/query-state'
import { Label } from '@/components/ui/label'
import { api } from '@/lib/api'
import { minutesFor } from '@/lib/pace'
import { finishDate, type Summary } from '@/lib/summary'
import { cn } from '@/lib/utils'

type Option = { count: number; days: number }
type FinishOptions = { newPerDay: Option[]; reviewsPerRound: Option[] }

const noticeableDays = 21
const everyDay = 7
const weeks = [everyDay, 5, 3, 2]

export function FinishComparison({ summary }: { summary: Summary }) {
  const { date, newPerDay, reviewsPerRound } = summary
  const [isOpen, setIsOpen] = useState(false)
  const [daysPerWeek, setDaysPerWeek] = useState(everyDay)
  const options = useQuery({
    queryKey: ['summary', 'finish-options', newPerDay, reviewsPerRound, daysPerWeek],
    queryFn: () => api<FinishOptions>(`/finish-options?daysPerWeek=${daysPerWeek}`),
    enabled: isOpen,
    placeholderData: keepPreviousData,
  })
  return (
    <details className="group/fold mt-3 border-y" onToggle={(event) => setIsOpen(event.currentTarget.open)}>
      <summary className="flex min-h-12 cursor-pointer list-none items-center gap-3 outline-none hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring/50">
        <span className="flex-1 group-open/fold:font-bold">比較不同個數多久學完</span>
        <ChevronDown aria-hidden className="size-5 shrink-0 group-open/fold:rotate-180" />
      </summary>
      {isOpen && (
        <div className="space-y-6 pt-2 pb-5">
          <div className="flex items-center gap-3">
            <Label htmlFor="days-per-week" className="text-base font-normal">
              我打算
            </Label>
            <select
              id="days-per-week"
              className="h-11 border bg-background px-3 outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
              value={daysPerWeek}
              onChange={(event) => setDaysPerWeek(Number(event.target.value))}
            >
              {weeks.map((count) => (
                <option key={count} value={count}>
                  {count === everyDay ? '每天來' : `一週來 ${count} 天`}
                </option>
              ))}
            </select>
          </div>
          <QueryState query={options}>
            {(data) => (
              <>
                <Comparison title="每天新單字" options={data.newPerDay} chosen={newPerDay} date={date} minutes={(count) => minutesFor(reviewsPerRound + count * 2)} />
                {addingWordsHardlyHelps(data.newPerDay, newPerDay) ? (
                  <p>每天學更多新單字，學完的時間也差不多，因為複習變多時，新單字會先減少。想早點學完，可以調多每輪複習。</p>
                ) : (
                  largestAreAlike(data.newPerDay) && <p>個數調到很多時，學完的時間就差不多，因為複習變多時，新單字會先減少。</p>
                )}
                {newPerDay > 0 && (
                  <Comparison title="每輪複習" options={data.reviewsPerRound} chosen={reviewsPerRound} date={date} minutes={(count) => minutesFor(count + newPerDay * 2)} />
                )}
                {newPerDay > 0 && largestAreAlike(data.reviewsPerRound) && <p>每輪複習調到很多時，學完的時間就差不多，因為每天到期的已經做得完。</p>}
              </>
            )}
          </QueryState>
          <p className="text-muted-foreground">以來的日子都做完一輪推算，分鐘是做滿一輪的時間。</p>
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

function largestAreAlike(options: Option[]) {
  const [second, most] = options.slice(-2)
  return most !== undefined && Math.abs(second.days - most.days) < noticeableDays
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

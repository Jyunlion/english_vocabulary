import { useState } from 'react'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { ChevronDown } from 'lucide-react'
import { QueryState } from '@/components/query-state'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { api } from '@/lib/api'
import { minutesFor } from '@/lib/pace'
import { finishDate, type Summary } from '@/lib/summary'
import { cn } from '@/lib/utils'
import { daysUntil, describeTarget, shortDate, type Change, type FinishOptions, type Option } from './finish-target'

const noticeableDays = 21
const everyDay = 7
const targetKey = 'target-date'
const weeks = [everyDay, 5, 3, 2]

export function FinishComparison({ summary, onChange }: { summary: Summary; onChange: (change: Change) => void }) {
  const { date, newPerDay, reviewsPerRound } = summary
  const [isOpen, setIsOpen] = useState(false)
  const [daysPerWeek, setDaysPerWeek] = useState(everyDay)
  const [target, setTarget] = useState(() => localStorage.getItem(targetKey) ?? '')
  const upcoming = target > date ? target : ''
  const options = useQuery({
    queryKey: ['summary', 'finish-options', newPerDay, reviewsPerRound, daysPerWeek, upcoming],
    queryFn: () => api<FinishOptions>(`/finish-options?daysPerWeek=${daysPerWeek}${upcoming && `&target=${upcoming}`}`),
    enabled: isOpen,
    placeholderData: keepPreviousData,
  })

  function chooseTarget(day: string) {
    setTarget(day)
    if (day) localStorage.setItem(targetKey, day)
    else localStorage.removeItem(targetKey)
  }

  return (
    <details className="group/fold mt-3 border-y" onToggle={(event) => setIsOpen(event.currentTarget.open)}>
      <summary className="flex min-h-12 cursor-pointer list-none items-center gap-3 outline-none hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring/50">
        <span className="flex-1 group-open/fold:font-bold">{upcoming ? `看 ${shortDate(upcoming)} 前學不學得完` : '比較不同個數，或填考試日期'}</span>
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
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
            <Label htmlFor="target-date" className="text-base font-normal">
              有考試或目標日期
            </Label>
            <input
              id="target-date"
              type="date"
              className="h-11 border bg-background px-3 outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
              min={dayAfter(date)}
              value={target}
              onChange={(event) => chooseTarget(event.target.value)}
            />
            {target && (
              <Button variant="ghost" className="h-11 text-base" onClick={() => chooseTarget('')}>
                清除
              </Button>
            )}
            {target && !upcoming && <p className="w-full">這一天已經過了，可以選新的日期。</p>}
          </div>
          <QueryState query={options}>
            {(data) => (
              <>
                {upcoming && <TargetVerdict {...describeTarget(data, summary, upcoming)} day={shortDate(upcoming)} onChange={onChange} />}
                <Comparison title="每天新單字" options={data.newPerDay} chosen={newPerDay} date={date} target={upcoming} minutes={(count) => minutesFor(reviewsPerRound + count * 2)} />
                {addingWordsHardlyHelps(data.newPerDay, newPerDay) ? (
                  <p>每天學更多新單字，學完的時間也差不多，因為複習變多時，新單字會先減少。想早點學完，可以調多每輪複習。</p>
                ) : (
                  largestAreAlike(data.newPerDay) && <p>個數調到很多時，學完的時間就差不多，因為複習變多時，新單字會先減少。</p>
                )}
                {newPerDay > 0 && (
                  <Comparison title="每輪複習" options={data.reviewsPerRound} chosen={reviewsPerRound} date={date} target={upcoming} minutes={(count) => minutesFor(count + newPerDay * 2)} />
                )}
                {newPerDay > 0 && largestAreAlike(data.reviewsPerRound) && <p>每輪複習調到很多時，學完的時間就差不多，因為每天到期的已經做得完。</p>}
              </>
            )}
          </QueryState>
          <p className="text-muted-foreground">假設來的那幾天都做完一輪。「一輪」是複習排滿時大約要花的時間。</p>
        </div>
      )}
    </details>
  )
}

type TargetVerdictProps = ReturnType<typeof describeTarget> & { day: string; onChange: (change: Change) => void }

function TargetVerdict({ text, change, day, onChange }: TargetVerdictProps) {
  return (
    <div>
      <p className="text-lg">{text}</p>
      {change && (
        <Button className="mt-3 h-12 text-base" onClick={() => onChange(change)}>
          {'newPerDay' in change ? `每天新單字改成 ${change.newPerDay} 個` : `每輪複習改成 ${change.reviewsPerRound} 個`}
        </Button>
      )}
      <p className="mt-3">有些單字會排到 {day} 以後才再問，是因為預計到那時大多還想得起來。</p>
    </div>
  )
}

function dayAfter(date: string) {
  const day = new Date(`${date}T00:00:00Z`)
  day.setUTCDate(day.getUTCDate() + 1)
  return day.toISOString().slice(0, 10)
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

function learnedBefore(count: number, isFinished: boolean) {
  return isFinished ? '整本學完' : `約 ${count} 個`
}

type ComparisonProps = { title: string; options: Option[]; chosen: number; date: string; target: string; minutes: (count: number) => number }

function Comparison({ title, options, chosen, date, target, minutes }: ComparisonProps) {
  return (
    <table className="w-full">
      <thead>
        <tr className="border-b text-left">
          <th className="py-2 font-bold">{title}</th>
          <th className="py-2 font-bold">{target ? `${shortDate(target)} 前學過` : '學完'}</th>
          <th className="py-2 text-right font-bold">一輪</th>
        </tr>
      </thead>
      <tbody>
        {options.map(({ count, days, learnedByTarget }) => (
          <tr key={count} aria-current={count === chosen || undefined} className={cn('border-b last:border-b-0', count === chosen && 'bg-field font-bold')}>
            <td className="py-2 tabular-nums">{count} 個</td>
            <td className="py-2 tabular-nums">{target && learnedByTarget !== undefined ? learnedBefore(learnedByTarget, daysUntil(date, target) > days) : finishDate(date, days)}</td>
            <td className="py-2 text-right whitespace-nowrap tabular-nums">{minutes(count)} 分鐘</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

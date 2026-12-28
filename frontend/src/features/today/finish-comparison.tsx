import { useState } from 'react'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { QueryState } from '@/components/query-state'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { api } from '@/lib/api'
import { minutesFor } from '@/lib/pace'
import { everyDay, finishDate, type Summary } from '@/lib/summary'
import { targetDateOf } from '@/lib/target-date'
import { cn } from '@/lib/utils'
import { daysUntil, describeChange, describeTarget, exactDaysPerWeek, recentDaysPerWeek, shortDate, type Change, type FinishOptions, type Option } from './finish-target'
import { useSaveExamPlan } from './use-exam-plan'

const noticeableDays = 21
const recently = 'recently'
const weeks = [everyDay, 6, 5, 4, 3, 2, 1]

export function FinishComparison({ summary, onChange }: { summary: Summary; onChange: (change: Change) => void }) {
  const { date, newPerDay, reviewsPerRound } = summary
  const recentDays = recentDaysPerWeek(summary)
  const [planned, setPlanned] = useState(summary.daysPerWeek)
  const daysPerWeek = planned ?? exactDaysPerWeek(summary) ?? everyDay
  const [target, setTarget] = useState(targetDateOf(summary))
  const attendance = daysPerWeek >= everyDay ? null : planned === undefined ? '照最近來的天數' : `一週來 ${planned} 天`
  const save = useSaveExamPlan()
  const upcoming = target > date ? target : ''
  const options = useQuery({
    queryKey: ['summary', 'finish-options', newPerDay, reviewsPerRound, daysPerWeek, upcoming],
    queryFn: () => api<FinishOptions>(`/finish-options?daysPerWeek=${daysPerWeek}${upcoming && `&target=${upcoming}`}`),
    placeholderData: keepPreviousData,
  })

  function chooseTarget(day: string) {
    setTarget(day)
    if (!day || day > date) save.mutate({ targetDate: day })
  }

  function chooseDays(count: number) {
    setPlanned(count)
    save.mutate({ daysPerWeek: count })
  }

  return (
    <div className="mt-6 space-y-6">
      <h3 className="font-bold">比較不同個數多久學完</h3>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <Label htmlFor="days-per-week" className="shrink-0 text-base font-normal">
          我打算
        </Label>
        <select
          id="days-per-week"
          className="h-11 max-w-full border bg-background px-3 outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
          value={planned ?? (recentDays ? recently : everyDay)}
          onChange={(event) => chooseDays(Number(event.target.value))}
        >
          {planned === undefined && recentDays && (
            <option value={recently}>
              照最近這樣（{summary.latelyDays} 天來 {summary.activeLately} 天）
            </option>
          )}
          {weeks.map((count) => (
            <option key={count} value={count}>
              {count === everyDay ? '每天來' : `一週來 ${count} 天`}
              {planned !== undefined && count === recentDays && '（最近大約這樣）'}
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
      <p>下面算的是來的那幾天都做完一輪{planned === undefined && (summary.unfinishedLately ?? 0) > 0 && '，所以比首頁照最近份量算的早'}。</p>
      <QueryState query={options}>
        {(data) => (
          <>
            {upcoming && <TargetVerdict {...describeTarget(data, summary, upcoming)} day={shortDate(upcoming, date)} minutesAfter={(change) => minutesFor((change.reviewsPerRound ?? reviewsPerRound) + (change.newPerDay ?? newPerDay) * 2)} minutesNow={minutesFor(reviewsPerRound + newPerDay * 2)} onChange={onChange} />}
            <Comparison title="每天新單字" attendance={attendance} options={data.newPerDay} chosen={newPerDay} date={date} target={upcoming} minutes={(count) => minutesFor(reviewsPerRound + count * 2)} />
            {!upcoming && (addingWordsHardlyHelps(data.newPerDay, newPerDay) ? (
              <p>每天學更多新單字，學完的時間也差不多，因為複習變多時，新單字會先減少。{moreReviewsHelp(data.reviewsPerRound, reviewsPerRound) && '想早點學完，可以調多每輪複習。'}</p>
            ) : (
              largestAreAlike(data.newPerDay) && <p>每天 {secondLargest(data.newPerDay)} 個以上，學完的時間就差不多，因為複習變多時，新單字會先減少。</p>
            ))}
            {newPerDay > 0 && (
              <Comparison title="每輪複習" attendance={attendance} options={data.reviewsPerRound} chosen={reviewsPerRound} date={date} target={upcoming} minutes={(count) => minutesFor(count + newPerDay * 2)} />
            )}
            {!upcoming && newPerDay > 0 && largestAreAlike(data.reviewsPerRound) && <p>每輪複習 {secondLargest(data.reviewsPerRound)} 個以上，學完的時間就差不多，因為每天到期的大多做得完了。</p>}
          </>
        )}
      </QueryState>
      {save.error && (
        <p role="alert" className="text-destructive">
          {save.error.message}
        </p>
      )}
      <p className="text-muted-foreground">「一輪」是複習排滿時大約要花的時間。</p>
    </div>
  )
}

type TargetVerdictProps = ReturnType<typeof describeTarget> & { day: string; minutesAfter: (change: Change) => number; minutesNow: number; onChange: (change: Change) => void }

function TargetVerdict({ text, change, day, minutesAfter, minutesNow, onChange }: TargetVerdictProps) {
  return (
    <div>
      <p className="text-lg">{text}</p>
      {change && (
        <>
          <Button className="mt-3 h-auto min-h-12 max-w-full py-2 text-base whitespace-normal" onClick={() => onChange(change)}>
            {describeChange(change)}
          </Button>
          <p className="mt-3">
            改了以後，複習排滿時一輪大約 {minutesAfter(change)} 分鐘，現在是 {minutesNow} 分鐘。
          </p>
        </>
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

function secondLargest(options: Option[]) {
  return options.at(-2)?.count
}

function moreReviewsHelp(options: Option[], chosen: number) {
  const now = options.find(({ count }) => count === chosen)
  return now !== undefined && options.some(({ count, days }) => count > chosen && days <= now.days - noticeableDays)
}

function learnedBefore(count: number, isFinished: boolean) {
  return isFinished ? '整本學完' : `約 ${count} 個`
}

type ComparisonProps = { title: string; attendance: string | null; options: Option[]; chosen: number; date: string; target: string; minutes: (count: number) => number }

function Comparison({ title, attendance, options, chosen, date, target, minutes }: ComparisonProps) {
  return (
    <table className="w-full">
      <thead>
        <tr className="border-b text-left">
          <th className="py-2 pr-3 font-bold whitespace-nowrap">{title}</th>
          <th className="py-2 font-bold">{target ? `${shortDate(target, date)} 前學過` : '學完'}{attendance && <span className="font-normal">（{attendance}）</span>}</th>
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

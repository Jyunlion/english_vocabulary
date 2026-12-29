import { useState } from 'react'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { QueryState } from '@/components/query-state'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { api } from '@/lib/api'
import { minutesFor } from '@/lib/pace'
import { describePlan, everyDay, finishDate, type Summary } from '@/lib/summary'
import { targetDateOf } from '@/lib/target-date'
import { cn } from '@/lib/utils'
import { daysUntil, describeChange, describeTarget, recentDaysPerWeek, shortDate, type Change, type FinishOptions, type Option } from './finish-target'
import { useSaveExamPlan } from './use-exam-plan'

const recently = 'recently'
const weeks = [everyDay, 6, 5, 4, 3, 2, 1]

export function FinishComparison({ summary, onChange }: { summary: Summary; onChange: (change: Change) => void }) {
  const { date, newPerDay, reviewsPerRound } = summary
  const recentDays = recentDaysPerWeek(summary)
  const [planned, setPlanned] = useState(summary.daysPerWeek)
  const daysPerWeek = planned ?? everyDay
  const [target, setTarget] = useState(targetDateOf(summary))
  const attendance = daysPerWeek < everyDay ? `一週來 ${planned} 天` : null
  const save = useSaveExamPlan()
  const upcoming = target > date ? target : ''
  const isAsLately = planned === undefined && recentDays !== null
  const pace = isAsLately ? 'recent' : daysPerWeek
  const options = useQuery({
    queryKey: ['summary', 'finish-options', newPerDay, reviewsPerRound, pace, upcoming],
    queryFn: () => api<FinishOptions>(`/finish-options?daysPerWeek=${pace}${upcoming && `&target=${upcoming}`}`),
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
              {describePlan({ daysPerWeek: count })}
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
      <QueryState query={options}>
        {(data) => (
          <>
            {upcoming && <TargetVerdict {...describeTarget(data, summary, upcoming)} minutesAfter={(change) => minutesFor((change.reviewsPerRound ?? reviewsPerRound) + (change.newPerDay ?? newPerDay) * 2)} minutesNow={minutesFor(reviewsPerRound + newPerDay * 2)} onChange={onChange} />}
            <Comparison title="每天新單字" attendance={attendance} options={data.newPerDay} chosen={newPerDay} date={date} target={upcoming} minutes={(count) => minutesFor(reviewsPerRound + count * 2)} />
            {newPerDay > 0 && (
              <Comparison title="每輪複習" attendance={attendance} options={data.reviewsPerRound} chosen={reviewsPerRound} date={date} target={upcoming} minutes={(count) => minutesFor(count + newPerDay * 2)} />
            )}
          </>
        )}
      </QueryState>
      {save.error && (
        <p role="alert" className="text-destructive">
          {save.error.message}
        </p>
      )}
    </div>
  )
}

type TargetVerdictProps = ReturnType<typeof describeTarget> & { minutesAfter: (change: Change) => number; minutesNow: number; onChange: (change: Change) => void }

function TargetVerdict({ text, change, minutesAfter, minutesNow, onChange }: TargetVerdictProps) {
  return (
    <div>
      <p className="text-lg">{text}</p>
      {change && (
        <>
          <Button className="mt-3 h-auto min-h-12 max-w-full py-2 text-base whitespace-normal" onClick={() => onChange(change)}>
            {describeChange(change)}
          </Button>
          <p className="mt-2 text-muted-foreground">
            一輪最多約 {minutesAfter(change)} 分鐘，現在是 {minutesNow} 分鐘
          </p>
        </>
      )}
    </div>
  )
}

function dayAfter(date: string) {
  const day = new Date(`${date}T00:00:00Z`)
  day.setUTCDate(day.getUTCDate() + 1)
  return day.toISOString().slice(0, 10)
}

function learnedBefore(count: number, isFinished: boolean) {
  return isFinished ? '整本學完' : `約 ${count} 個`
}

type ComparisonProps = { title: string; attendance: string | null; options: Option[]; chosen: number; date: string; target: string; minutes: (count: number) => number }

function Comparison({ title, attendance, options, chosen, date, target, minutes }: ComparisonProps) {
  const longest = Math.max(1, ...options.map(({ days, learnedByTarget }) => learnedByTarget ?? days))
  return (
    <table className="w-full">
      <thead>
        <tr className="border-b text-left">
          <th className="py-2 pr-3 font-bold whitespace-nowrap">{title}</th>
          <th className="py-2 font-bold">{target ? `${shortDate(target, date)} 前學過` : '學完'}{attendance && <span className="font-normal">（{attendance}）</span>}</th>
          <th className="py-2 text-right font-bold">一輪最多</th>
        </tr>
      </thead>
      <tbody>
        {options.map(({ count, days, learnedByTarget }) => (
          <tr key={count} aria-current={count === chosen || undefined} className={cn('border-b last:border-b-0', count === chosen && 'bg-field font-bold')}>
            <td className="py-2 tabular-nums">{count} 個</td>
            <td className="py-2 pr-3 tabular-nums">
              {target && learnedByTarget !== undefined ? learnedBefore(learnedByTarget, daysUntil(date, target) > days) : finishDate(date, days)}
              <span aria-hidden className="mt-1 block h-1.5 bg-foreground" style={{ width: `${(100 * (learnedByTarget ?? days)) / longest}%` }} />
            </td>
            <td className="py-2 text-right whitespace-nowrap tabular-nums">{minutes(count)} 分鐘</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

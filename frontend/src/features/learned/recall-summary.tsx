import { ChevronDown } from 'lucide-react'
import { describeFirstWeek } from '@/lib/summary'
import type { Learned } from './api'
import { dayLabel } from './day-label'

const enoughReviews = 20
const lowShare = 0.8

type RecallShareProps = Pick<Learned, 'recall' | 'recallBefore' | 'longRecall' | 'firmCount' | 'firstWeek'>

export function RecallShare({ recall, recallBefore, longRecall, firmCount, firstWeek }: RecallShareProps) {
  const lookBack = describeFirstWeek(firstWeek)
  if (recall.reviewed < enoughReviews) return null
  return (
    <section className="mb-8 bg-field px-5 py-6 sm:px-8">
      <h2 className="text-2xl font-bold">最近 30 天記得 {percent(recall)}%</h2>
      <p className="mt-2">
        複習 {recall.reviewed} 次，第一次就想起來 {recall.remembered} 次。{recallBefore.reviewed >= enoughReviews && compared(percent(recall), percent(recallBefore))}
        {recall.remembered / recall.reviewed < lowShare && '忘掉的會自動多複習幾次。'}
      </p>
      {longRecall && longRecall.words > 0 && (
        <p className="mt-2">
          有 {longRecall.words} 個單字，隔了一個月以上沒複習，再問時還想得起來。隔最久的是 <span lang="en">{longRecall.longest}</span>，隔了 {longRecall.longestDays} 天。
        </p>
      )}
      {lookBack && <p className="mt-2">{lookBack}</p>}
      <p className="mt-2">{firmCount > 0 ? `已經記牢 ${firmCount} 個，預計隔三個星期還想得起來。忘了的先不算，再想起來幾次就會加回來。` : '還沒有「記牢了」的單字：下次複習排到三個星期以後的才算，多複習幾次就會有。'}</p>
    </section>
  )
}

function percent({ reviewed, remembered }: Learned['recall']) {
  return Math.round((remembered / reviewed) * 100)
}

function compared(now: number, before: number) {
  if (now < before) return ''
  return now === before ? `再前 30 天也是 ${before}%。` : `再前 30 天是 ${before}%，進步了 ${now - before}%。`
}

export function UpcomingReviews({ upcoming, today, isLearning }: Pick<Learned, 'upcoming' | 'today'> & { isLearning: boolean }) {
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
      <p className="mb-5 ml-4 text-muted-foreground">每天算一輪，做不完的往後排。之後答錯的{isLearning && '和新學的單字'}還會再加進來。</p>
    </details>
  )
}

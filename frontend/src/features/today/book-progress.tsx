import { useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { ChevronDown } from 'lucide-react'
import { Link } from 'react-router'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { api } from '@/lib/api'
import { minutesFor } from '@/lib/pace'
import { targetDateOf } from '@/lib/target-date'
import { describeJourney, describeKnown, describeMoreReviews, describePlan, describeRecentGains, describeRepeatsLeft, finishAtRecentPace, finishEstimate, hasFinishedBook, isSlowedByReviews, wordsLeft, type Summary } from '@/lib/summary'
import { FinishComparison } from './finish-comparison'
import { describeChange, describeTimeLeft, shortDate, smallerRound, type Change } from './finish-target'
import { useShareTargetDate } from './use-exam-plan'

const newPerDayChoices = [0, 5, 10, 15, 20, 30]
const reviewsPerRoundChoices = [20, 30, 40, 50]

export function BookProgress({ summary }: { summary: Summary }) {
  const finish = finishEstimate(summary)
  const gains = describeRecentGains(summary)
  const known = describeKnown(summary)
  const repeats = describeRepeatsLeft(summary)
  const recent = finishAtRecentPace(summary)
  const moreReviews = describeMoreReviews(summary)
  const isPlanned = recent === null || summary.daysPerWeek !== undefined
  const timeLeft = describeTimeLeft(summary, targetDateOf(summary))
  if (hasFinishedBook(summary)) {
    return (
      <section className="bg-field px-5 py-8 sm:px-8">
        <h2 className="text-3xl font-bold">整本書學完了</h2>
        <p className="mt-3 text-lg">{describeJourney(summary)}</p>
        <p className="mt-3">接下來照每天的複習做，就能一直記得。</p>
        <Button asChild variant="outline" className="mt-7 h-12 text-base">
          <Link to="/learned">看記得多少</Link>
        </Button>
        <DailyAmount summary={summary} />
      </section>
    )
  }
  return (
    <section>
      <h2 className="text-xl font-bold">
        學過 {summary.learnedCount} 個，{wordsLeft(summary) > 0 ? `還剩 ${wordsLeft(summary)} 個` : `書裡共 ${summary.wordCount} 個`}
      </h2>
      <progress className="book-progress mt-3" aria-label="全書進度" max={summary.wordCount} value={summary.learnedCount} />
      {(known || gains) && (
        <p className="mt-3">
          {known}
          {gains}
        </p>
      )}
      {repeats && <p className="mt-3">{repeats}</p>}
      {summary.newPerDay === 0 && summary.notIntroduced > 0 && <p className="mt-3">每天新單字是 0 個，現在只複習，不學新的。</p>}
      {finish && (
        <p className="mt-3">
          {recent}
          {!isPlanned && moreReviews}
          {describePlan(summary)}一輪的話，{finish}。{isSlowedByReviews(summary) && `日期已經算進複習累積時新單字會先變少。`}
          {summary.expectsKnown && '日期也算進了後面早就會的字，先照現在的比例估。'}
          {isPlanned && moreReviews}
        </p>
      )}
      {timeLeft && <p className="mt-3 font-bold">{timeLeft}</p>}
      <DailyAmount summary={summary} />
      {summary.notIntroduced < summary.wordCount && (
        <Button asChild variant="outline" className="mt-4 h-12 text-base">
          <Link to="/learned">看學過的單字</Link>
        </Button>
      )}
    </section>
  )
}

type CountSelectProps = { id: string; label: string; value: number; choices: number[]; onChange: (count: number) => void }

function CountSelect({ id, label, value, choices, onChange }: CountSelectProps) {
  const options = [...new Set([...choices, value])].sort((a, b) => a - b)
  return (
    <div className="flex items-center gap-3">
      <Label htmlFor={id} className="text-base font-normal">
        {label}
      </Label>
      <select
        id={id}
        className="h-11 border bg-background px-3 outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
      >
        {options.map((count) => (
          <option key={count} value={count}>
            {count} 個
          </option>
        ))}
      </select>
    </div>
  )
}

function DailyAmount({ summary }: { summary: Summary }) {
  const queryClient = useQueryClient()
  const save = useMutation({
    mutationFn: async ({ newPerDay, reviewsPerRound }: Change) => {
      if (reviewsPerRound !== undefined) await api('/settings', 'PUT', { reviewsPerRound })
      if (newPerDay !== undefined) await api('/settings', 'PUT', { newPerDay })
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['summary'] }),
  })
  const [isOpen, setIsOpen] = useState(false)
  useShareTargetDate(summary)
  const { newPerDay, reviewsPerRound } = { ...summary, ...(save.isPending ? save.variables : {}) }
  const hasNewWords = summary.notIntroduced > 0
  const newWords = Math.min(newPerDay, summary.notIntroduced)
  const target = targetDateOf(summary)
  const smaller = smallerRound(summary)
  return (
    <details className="group/fold mt-5 border-y" onToggle={(event) => setIsOpen(event.currentTarget.open)}>
      <summary className="flex min-h-14 cursor-pointer list-none items-center gap-3 py-2 outline-none hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring/50">
        <span className="flex-1">
          <span className="block group-open/fold:font-bold">{!hasNewWords ? '調整每天的份' : target > summary.date ? `調整每天的份，看 ${shortDate(target, summary.date)} 前學不學得完` : '調整每天的份、填考試日期'}</span>
          <span className="block text-muted-foreground group-open/fold:hidden">
            {hasNewWords && `每天新單字 ${newPerDay} 個，`}每輪複習 {reviewsPerRound} 個{smaller && '。想輕鬆一點，可以調少'}
          </span>
        </span>
        <ChevronDown aria-hidden className="size-5 shrink-0 group-open/fold:rotate-180" />
      </summary>
      <div className="pt-2 pb-5">
        {smaller && (
          <div className="mb-6">
            <p>
              {describeChange(smaller)}的話，一輪大約 {minutesFor((smaller.reviewsPerRound ?? reviewsPerRound) + (smaller.newPerDay ?? newPerDay) * 2)} 分鐘，比較容易做完；照最近做的份量，學完整本的時間差不多。
            </p>
            <Button variant="outline" className="mt-3 h-12 text-base" disabled={save.isPending} onClick={() => save.mutate(smaller)}>
              改成這樣
            </Button>
          </div>
        )}
        <div className="flex flex-wrap gap-x-8 gap-y-3">
          {hasNewWords && (
            <CountSelect id="new-per-day" label="每天新單字" value={newPerDay} choices={newPerDayChoices} onChange={(count) => save.mutate({ newPerDay: count })} />
          )}
          <CountSelect id="reviews-per-round" label="每輪複習" value={reviewsPerRound} choices={reviewsPerRoundChoices} onChange={(count) => save.mutate({ reviewsPerRound: count })} />
        </div>
        <p className="mt-3 text-muted-foreground">複習排滿時，一輪大約 {minutesFor(reviewsPerRound + newWords * 2)} 分鐘。</p>
        {save.error && (
          <p role="alert" className="mt-3 text-destructive">
            {save.error.message}
          </p>
        )}
        {hasNewWords && isOpen && <FinishComparison summary={summary} onChange={save.mutate} />}
      </div>
    </details>
  )
}

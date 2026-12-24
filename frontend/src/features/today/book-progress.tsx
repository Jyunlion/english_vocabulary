import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Link } from 'react-router'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { useRelatedTerms } from '@/features/learned/api'
import { api } from '@/lib/api'
import { minutesFor } from '@/lib/pace'
import { describeJourney, describeRecentGains, finishAtRecentPace, finishEstimate, hasFinishedBook, isSlowedByReviews, type Summary } from '@/lib/summary'
import { FinishComparison } from './finish-comparison'

const newPerDayChoices = [0, 5, 10, 15, 20, 30]
const reviewsPerRoundChoices = [20, 30, 40, 50]
const mostReviewsPerRound = Math.max(...reviewsPerRoundChoices)

export function BookProgress({ summary }: { summary: Summary }) {
  const finish = finishEstimate(summary)
  const gains = describeRecentGains(summary)
  const recent = finishAtRecentPace(summary)
  if (hasFinishedBook(summary)) {
    return (
      <section className="bg-field px-5 py-8 sm:px-8">
        <h2 className="text-3xl font-bold">整本書學完了</h2>
        <p className="mt-3 text-lg">{describeJourney(summary)}</p>
        <p className="mt-3">接下來照每天的複習做，就能一直記得。</p>
        <Button asChild variant="outline" className="mt-7 h-12 text-base">
          <Link to="/learned">看記得多少</Link>
        </Button>
        <RoundSize summary={summary} />
      </section>
    )
  }
  return (
    <section>
      <h2 className="text-xl font-bold">
        學過 {summary.learnedCount} 個，書裡共 {summary.wordCount} 個
      </h2>
      <progress className="book-progress mt-3" aria-label="全書進度" max={summary.wordCount} value={summary.learnedCount} />
      <RelatedProgress />
      {gains && <p className="mt-3">{gains}</p>}
      {summary.newPerDay === 0 && summary.notIntroduced > 0 && <p className="mt-3">每天新單字是 0 個，現在只複習，不學新的。</p>}
      {finish && (
        <p className="mt-3">
          {recent && `到昨天為止的 ${summary.latelyDays} 天來了 ${summary.activeLately} 天，照這樣${recent}。`}
          每天都做完一輪的話，{finish}。{isSlowedByReviews(summary) && `日期已經算進複習累積時新單字會先變少${summary.reviewsPerRound < mostReviewsPerRound ? '；想早點學完，可以把每輪複習調多' : ''}。`}
        </p>
      )}
      <RoundSize summary={summary} />
      {summary.notIntroduced < summary.wordCount && (
        <Button asChild variant="outline" className="mt-4 h-12 text-base">
          <Link to="/learned">看學過的單字</Link>
        </Button>
      )}
    </section>
  )
}

function RelatedProgress() {
  const { data } = useRelatedTerms()
  const total = data ? data.size.derivatives + data.size.synonyms : 0
  if (!data || total === 0) return null
  return (
    <p className="mt-3">
      單字附的衍生字和同義字有 {total} 個{data.remembered > 0 && `，記得 ${data.remembered} 個`}。
      {data.remembered + data.waiting === 0 && '學過單字後就能練。'}
    </p>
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

function RoundSize({ summary }: { summary: Summary }) {
  const queryClient = useQueryClient()
  const save = useMutation({
    mutationFn: (setting: { newPerDay: number } | { reviewsPerRound: number }) => api('/settings', 'PUT', setting),
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['summary'] }),
  })
  const { newPerDay, reviewsPerRound } = { ...summary, ...(save.isPending ? save.variables : {}) }
  const newWords = Math.min(newPerDay, summary.notIntroduced)
  return (
    <div className="mt-5">
      <div className="flex flex-wrap gap-x-8 gap-y-3">
        {summary.notIntroduced > 0 && (
          <CountSelect id="new-per-day" label="每天新單字" value={newPerDay} choices={newPerDayChoices} onChange={(count) => save.mutate({ newPerDay: count })} />
        )}
        <CountSelect id="reviews-per-round" label="每輪複習" value={reviewsPerRound} choices={reviewsPerRoundChoices} onChange={(count) => save.mutate({ reviewsPerRound: count })} />
      </div>
      <p className="mt-3 text-muted-foreground">複習排滿時，一輪大約 {minutesFor(reviewsPerRound + newWords * 2)} 分鐘。</p>
      {summary.notIntroduced > 0 && <FinishComparison summary={summary} onChange={save.mutate} />}
      {save.error && (
        <p role="alert" className="mt-3 text-destructive">
          {save.error.message}
        </p>
      )}
    </div>
  )
}

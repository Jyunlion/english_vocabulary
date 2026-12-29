import { useState, type ReactNode } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { CalendarDays, ChevronDown, ChevronRight, TrendingUp } from 'lucide-react'
import { Link } from 'react-router'
import { IconLine } from '@/components/icon-line'
import { StackedBar } from '@/components/stacked-bar'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { api } from '@/lib/api'
import { minutesFor } from '@/lib/pace'
import { targetDateOf } from '@/lib/target-date'
import { describeJourney, describeRecentGains, finishForecasts, hasFinishedBook, moreReviews, type Summary } from '@/lib/summary'
import { FinishComparison } from './finish-comparison'
import { describeChange, describeTimeLeft, shortDate, smallerRound, type Change } from './finish-target'
import { useShareTargetDate } from './use-exam-plan'

const newPerDayChoices = [0, 5, 10, 15, 20, 30]
const reviewsPerRoundChoices = [20, 30, 40, 50]

export function BookProgress({ summary }: { summary: Summary }) {
  const { learnedCount, wordCount } = summary
  const firmCount = Math.min(summary.firmCount, learnedCount)
  if (hasFinishedBook(summary)) {
    return (
      <section className="bg-field px-5 py-8 sm:px-8">
        <h2 className="text-3xl font-bold">整本書學完了</h2>
        <p className="mt-3 text-lg">{describeJourney(summary)}</p>
        <div className="mt-5">
          <StackedBar
            label="記牢的單字"
            max={wordCount}
            value={firmCount}
            portions={[
              { name: '記牢', count: firmCount },
              { name: '還在複習', count: wordCount - firmCount },
            ]}
          />
        </div>
        <Button asChild variant="outline" className="mt-7 h-12 text-base">
          <Link to="/learned">看記得多少</Link>
        </Button>
        <DailyAmount summary={summary} />
      </section>
    )
  }
  const gains = describeRecentGains(summary)
  const timeLeft = describeTimeLeft(summary, targetDateOf(summary))
  return (
    <section>
      <h2 className="text-xl font-bold">全書進度</h2>
      <div className="mt-4">
        <StackedBar
          label="全書進度"
          max={wordCount}
          value={learnedCount}
          portions={[
            { name: '記牢', count: firmCount },
            { name: '還在複習', count: learnedCount - firmCount },
            { name: '還沒學', count: wordCount - learnedCount },
          ]}
        />
      </div>
      {gains && (
        <IconLine Icon={TrendingUp} className="mt-3">
          {gains}
        </IconLine>
      )}
      {summary.newPerDay === 0 && summary.notIntroduced > 0 && <p className="mt-3">每天新單字設為 0 個，現在只複習。</p>}
      <dl className="mt-6 space-y-4 empty:hidden">
        {finishForecasts(summary).map(({ finish, basis }) => (
          <div key={basis}>
            <dt className="text-muted-foreground">預計學完（{basis}）</dt>
            <dd className="text-2xl leading-tight font-bold">{finish}</dd>
          </div>
        ))}
      </dl>
      {timeLeft && (
        <IconLine Icon={CalendarDays} className="mt-4 font-bold">
          {timeLeft}
        </IconLine>
      )}
      <DailyAmount summary={summary} />
      {summary.notIntroduced < wordCount && (
        <Link to="/learned" className="flex min-h-14 items-center gap-3 border-b outline-none hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring/50">
          <span className="flex-1">看學過的單字</span>
          <ChevronRight aria-hidden className="size-5 shrink-0" />
        </Link>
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
  const more = smaller ? null : moreReviews(summary)
  return (
    <details className="group/fold mt-5 border-y" onToggle={(event) => setIsOpen(event.currentTarget.open)}>
      <summary className="flex min-h-14 cursor-pointer list-none items-center gap-3 py-2 outline-none hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring/50">
        <span className="flex-1">
          <span className="block group-open/fold:font-bold">{!hasNewWords ? '調整每天的份' : target > summary.date ? `調整每天的份，看 ${shortDate(target, summary.date)} 前學不學得完` : '調整每天的份、填考試日期'}</span>
          <span className="block text-muted-foreground group-open/fold:hidden">
            {hasNewWords && `每天新單字 ${newPerDay} 個，`}每輪複習 {reviewsPerRound} 個
            {smaller && '，可以改輕鬆一點'}
            {more && `，調多可以早 ${more.saved}學完`}
          </span>
        </span>
        <ChevronDown aria-hidden className="size-5 shrink-0 group-open/fold:rotate-180" />
      </summary>
      <div className="pt-2 pb-5">
        {smaller && (
          <Suggestion change={smaller} isSaving={save.isPending} onChange={save.mutate}>
            一輪大約 {minutesFor((smaller.reviewsPerRound ?? reviewsPerRound) + (smaller.newPerDay ?? newPerDay) * 2)} 分鐘，學完整本的時間差不多
          </Suggestion>
        )}
        {more && (
          <Suggestion change={{ reviewsPerRound: more.reviewsPerRound }} isSaving={save.isPending} onChange={save.mutate}>
            大約早 {more.saved}學完
          </Suggestion>
        )}
        <div className="flex flex-wrap gap-x-8 gap-y-3">
          {hasNewWords && (
            <CountSelect id="new-per-day" label="每天新單字" value={newPerDay} choices={newPerDayChoices} onChange={(count) => save.mutate({ newPerDay: count })} />
          )}
          <CountSelect id="reviews-per-round" label="每輪複習" value={reviewsPerRound} choices={reviewsPerRoundChoices} onChange={(count) => save.mutate({ reviewsPerRound: count })} />
        </div>
        <p className="mt-3 text-muted-foreground">一輪最多約 {minutesFor(reviewsPerRound + newWords * 2)} 分鐘</p>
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

type SuggestionProps = { change: Change; isSaving: boolean; onChange: (change: Change) => void; children: ReactNode }

function Suggestion({ change, isSaving, onChange, children }: SuggestionProps) {
  return (
    <div className="mb-6">
      <Button variant="outline" className="h-auto min-h-12 max-w-full py-2 text-base whitespace-normal" disabled={isSaving} onClick={() => onChange(change)}>
        {describeChange(change)}
      </Button>
      <p className="mt-2 text-muted-foreground">{children}</p>
    </div>
  )
}

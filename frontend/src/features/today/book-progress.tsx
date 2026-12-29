import { useState, type ReactNode } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { CalendarDays, ChevronDown, SlidersHorizontal, TrendingUp } from 'lucide-react'
import { IconLine } from '@/components/icon-line'
import { StackedBar } from '@/components/stacked-bar'
import { Button } from '@/components/ui/button'
import { api } from '@/lib/api'
import { minutesFor } from '@/lib/pace'
import { targetDateOf } from '@/lib/target-date'
import { describeJourney, describeRecentGains, finishForecasts, moreReviews, type Summary } from '@/lib/summary'
import { DailyChoices } from './daily-choices'
import { describeChange, describeTimeLeft, shortDate, smallerRound, type Change } from './finish-target'
import { fieldAtTop } from '@/lib/screen-top'
import { heroClass } from './hero-class'
import { useShareTargetDate } from './use-exam-plan'

export function BookProgress({ summary }: { summary: Summary }) {
  const { learnedCount, wordCount } = summary
  const firmCount = Math.min(summary.firmCount, learnedCount)
  const gains = describeRecentGains(summary)
  const timeLeft = describeTimeLeft(summary, targetDateOf(summary))
  return (
    <section>
      <h2 className={gains ? 'sr-only' : 'mb-2 text-lg font-bold'}>全書進度</h2>
      {gains && (
        <IconLine Icon={TrendingUp} className="mb-2">
          {gains}
        </IconLine>
      )}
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
      {summary.newPerDay === 0 && summary.notIntroduced > 0 && <p className="mt-3">每天新單字設為 0 個，現在只複習。</p>}
      {timeLeft && (
        <IconLine Icon={CalendarDays} className="mt-3 font-bold">
          {timeLeft}
        </IconLine>
      )}
      <DailyAmount summary={summary} />
    </section>
  )
}

export function FinishedBook({ summary, isHero = false }: { summary: Summary; isHero?: boolean }) {
  const { learnedCount, wordCount } = summary
  const firmCount = Math.min(summary.firmCount, learnedCount)
  return (
    <section ref={isHero ? fieldAtTop : undefined} className={isHero ? heroClass : undefined}>
      <h2 className={isHero ? 'text-3xl font-bold' : 'text-2xl font-bold'}>整本書學完了</h2>
      <p className="mt-2 text-lg">{describeJourney(summary)}</p>
      <div className="mt-4">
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
      <DailyAmount summary={summary} />
    </section>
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
  const [hasChosen, setHasChosen] = useState(false)
  useShareTargetDate(summary)
  const { newPerDay, reviewsPerRound } = { ...summary, ...(save.isPending ? save.variables : {}) }
  const hasNewWords = summary.notIntroduced > 0
  const target = targetDateOf(summary)
  const smaller = smallerRound(summary)
  const more = smaller || hasChosen ? null : moreReviews(summary)
  return (
    <details className="group/fold @container mt-3 border-y" onToggle={(event) => setIsOpen(event.currentTarget.open)}>
      <summary className="flex min-h-14 cursor-pointer list-none items-center gap-3 py-2 outline-none hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring/50">
        <span className="flex-1">
          {finishForecasts(summary).map((forecast, index) => (
            <Forecast key={forecast.basis} {...forecast} isMain={index === 0} />
          ))}
          <span className="flex items-start gap-2.5 group-open/fold:font-bold">
            <SlidersHorizontal aria-hidden className="mt-[0.2em] size-[1.2em] shrink-0" />
            <span className="text-balance">
              {!hasNewWords ? '調整每天的份' : target > summary.date ? `調整每天的份，看 ${shortDate(target, summary.date)} 前學不學得完` : '調整每天的份、填考試日期'}
            </span>
          </span>
          {smaller && <span className="block pl-[1.825em]">可以改輕鬆一點</span>}
          {more && <span className="block pl-[1.825em]">調多可以早 {more.saved}學完</span>}
        </span>
        <ChevronDown aria-hidden className="size-5 shrink-0 group-open/fold:rotate-180" />
      </summary>
      <div className="pt-2">
        {smaller && (
          <Suggestion change={smaller} isSaving={save.isPending} onChange={save.mutate}>
            每天大約 {minutesFor((smaller.reviewsPerRound ?? reviewsPerRound) + (smaller.newPerDay ?? newPerDay) * 2)} 分鐘，學完整本的時間差不多
          </Suggestion>
        )}
        {more && (
          <Suggestion change={{ reviewsPerRound: more.reviewsPerRound }} isSaving={save.isPending} onChange={save.mutate}>
            大約早 {more.saved}學完
          </Suggestion>
        )}
        <DailyChoices summary={summary} newPerDay={newPerDay} reviewsPerRound={reviewsPerRound} isOpen={isOpen} onChange={(change) => {
            setHasChosen(true)
            save.mutate(change)
          }} />
        {save.error && (
          <p role="alert" className="mt-3 text-destructive">
            {save.error.message}
          </p>
        )}
      </div>
    </details>
  )
}

function Forecast({ finish, basis, isMain }: { finish: string; basis: string; isMain: boolean }) {
  if (!isMain) {
    return (
      <span className="mb-1 flex flex-wrap gap-x-3 text-muted-foreground">
        {basis}
        <span>{finish}</span>
      </span>
    )
  }
  return (
    <span className="mb-1 block">
      <span className="block text-balance text-muted-foreground">預計學完（{basis}）</span>
      <span className="block text-2xl leading-tight font-bold @max-[18rem]:text-xl">{finish}</span>
    </span>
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

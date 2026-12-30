import type { ReactNode } from 'react'
import { BookOpen, ChevronRight } from 'lucide-react'
import { Link } from 'react-router'
import { DoneTitle } from '@/components/done-title'
import { DropExtraWordsButton } from '@/components/extra-words-button'
import { Button } from '@/components/ui/button'
import { describeDayStart } from '@/lib/kept-today'
import { rememberField } from '@/lib/growing-field'
import { describePages } from '@/lib/pages'
import { describeBacklog, describeCatchingUp, describeLaterReviews, describeReturn, describeTomorrow, inRound, stepsInRound, type Summary } from '@/lib/summary'
import { useReadings } from '@/features/book/api'
import { AwaitedEpisode } from '@/features/book/awaited-episode'
import { pageLink } from '@/features/book/place'
import { fieldAtTop } from '@/lib/screen-top'
import { cn } from '@/lib/utils'
import { heroClass } from './hero-class'
import { RoundHero, type RoundNow } from './round-hero'

export function Assignment({ summary, round }: { summary: Summary; round?: RoundNow }) {
  const total = inRound(summary)
  const started = summary.introducedToday + summary.reviewedToday > 0
  const recalledToday = summary.reviewedToday - summary.knownToday
  const dayStart = describeDayStart(summary.days.at(-2)?.active === true)
  if (!round && total === 0) {
    return (
      <FinishedRound title={started ? '今天的份做完了' : '今天沒有要學的'}>
        <p>
          {describeTomorrow(summary)}
          {summary.dueTomorrow > 0 && describeLaterReviews(summary)}
        </p>
        <EpisodeAhead summary={summary} />
        {dayStart && <p>{dayStart}</p>}
      </FinishedRound>
    )
  }
  if (!round && summary.roundFinished) {
    return (
      <FinishedRound title="今天的份做完了">
        <p>{describeBacklog(summary)}</p>
        <EpisodeAhead summary={summary} />
        {dayStart && <p>{dayStart}</p>}
      </FinishedRound>
    )
  }
  if (!round && summary.extraRound) {
    const hasSeen = summary.toRecall + summary.reviewsInRound > 0
    return (
      <FinishedRound title="今天的份做完了">
        {hasSeen && <p>多做的還剩 {total} 個，不做的之後會再問。</p>}
        <div className="flex flex-col items-start gap-2 pt-4 sm:flex-row sm:items-center">
          <ToStudy>{hasSeen ? '接著學' : `學加的 ${summary.newInRound} 個新單字`}</ToStudy>
          {!hasSeen && <DropExtraWordsButton />}
        </div>
      </FinishedRound>
    )
  }
  const newToday = summary.introducedToday - summary.knownToday + (summary.carriedOverToday ?? 0) + summary.newInRound
  const isFewerNewWords = summary.newInRound + summary.toRecall > 0 && newToday <= summary.newGoal && summary.newGoal < summary.newPerDay
  const laterReviews = summary.reviewsDue - summary.reviewsInRound
  return (
    <RoundHero
      opening={describeReturn(summary)}
      reviews={summary.reviewsInRound}
      newWords={summary.newInRound}
      toRecall={summary.toRecall}
      steps={stepsInRound(summary)}
      done={summary.introducedToday + recalledToday}
      laterReviews={laterReviews > 0 ? { count: laterReviews, reason: `先複習最容易忘的。${describeCatchingUp(summary)}` } : undefined}
      usualNewWords={isFewerNewWords ? { count: summary.newPerDay, reason: `複習比較多，今天一共學 ${newToday} 個新單字，複習變少以後再加回 ${summary.newPerDay} 個。` } : undefined}
      {...round}
    >
      {dayStart && <p>{dayStart}</p>}
      {summary.newInRound > 0 && <PagesInBook pages={summary.newPages} />}
    </RoundHero>
  )
}

function EpisodeAhead({ summary: { learnedThroughPage, newPerDay, extraWordsPaused } }: { summary: Summary }) {
  const { data: readings = [] } = useReadings()
  return <AwaitedEpisode readings={readings} learnedThroughPage={learnedThroughPage} newPerDay={extraWordsPaused ? 0 : newPerDay} />
}

export function FinishedRound({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section ref={fieldAtTop} className={cn(heroClass, 'lg:grid lg:grid-cols-2 lg:items-center lg:gap-x-14')}>
      <DoneTitle>{title}</DoneTitle>
      <div className="mt-3 space-y-2 text-lg text-pretty lg:mt-0">{children}</div>
    </section>
  )
}

export function PagesInBook({ pages = [] }: { pages?: number[] }) {
  if (pages.length === 0) return null
  return (
    <Link to={pageLink(pages[0])} className="-mx-2 flex min-h-11 w-fit items-center gap-2.5 px-2 outline-none hover:bg-background/50 focus-visible:ring-[3px] focus-visible:ring-ring/50">
      <BookOpen aria-hidden className="size-[1.2em] shrink-0" />
      <span className="min-w-0">
        新單字在書本<span className="inline-block">{describePages(pages)}</span>
      </span>
      <ChevronRight aria-hidden className="size-5 shrink-0" />
    </Link>
  )
}

export function ToStudy({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <Button asChild variant="outline" className={cn('h-14 w-full text-lg sm:w-56', className)}>
      <Link to="/study" onClick={({ currentTarget }) => rememberField(currentTarget.closest('section'))}>{children}</Link>
    </Button>
  )
}

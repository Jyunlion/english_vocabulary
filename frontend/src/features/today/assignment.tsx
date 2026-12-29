import type { ReactNode } from 'react'
import { BookOpen, ChevronRight } from 'lucide-react'
import { Link, useNavigate } from 'react-router'
import { DoneTitle } from '@/components/done-title'
import { DropExtraWordsButton, ExtraWordsButton } from '@/components/extra-words-button'
import { Button } from '@/components/ui/button'
import { describeDayStart } from '@/lib/kept-today'
import { rememberField } from '@/lib/growing-field'
import { describePages } from '@/lib/pages'
import { canLearnMore, describeBacklog, describeCatchingUp, describeLaterReviews, describeReturn, describeTomorrow, inRound, stepsInRound, type Summary } from '@/lib/summary'
import { useReadings } from '@/features/book/api'
import { AwaitedEpisode } from '@/features/book/awaited-episode'
import { pageLink } from '@/features/book/place'
import { fieldAtTop } from '@/lib/screen-top'
import { cn } from '@/lib/utils'
import { heroClass } from './hero-class'
import { PracticeOffer } from './practice-offer'
import { RoundHero, type RoundNow } from './round-hero'

export function Assignment({ summary, round }: { summary: Summary; round?: RoundNow }) {
  const navigate = useNavigate()
  const total = inRound(summary)
  const started = summary.introducedToday + summary.reviewedToday > 0
  const recalledToday = summary.reviewedToday - summary.knownToday
  const dayStart = describeDayStart(summary.days.at(-2)?.active === true)
  if (!round && total === 0) {
    return (
      <FinishedRound title={started ? '今天的份做完了' : '今天沒有要學的'} pages={summary.pagesToday} aside={<PracticeOffer summary={summary} />}>
        <p>
          {describeTomorrow(summary)}
          {summary.dueTomorrow > 0 && describeLaterReviews(summary)}
        </p>
        <EpisodeAhead summary={summary} />
        {dayStart && <p>{dayStart}</p>}
        {canLearnMore(summary) && (
          <div className="pt-4">
            <ExtraWordsButton summary={summary} onAdded={() => void navigate('/study')} />
          </div>
        )}
      </FinishedRound>
    )
  }
  if (!round && summary.roundFinished) {
    return (
      <FinishedRound title="今天的份做完了" pages={summary.pagesToday} aside={<PracticeOffer summary={summary} />}>
        <p>{describeBacklog(summary)}</p>
        <EpisodeAhead summary={summary} />
        {dayStart && <p>{dayStart}</p>}
        <div className="flex flex-col gap-3 pt-4 sm:flex-row sm:flex-wrap">
          <ToStudy>再複習 {summary.reviewsInRound} 個</ToStudy>
          {canLearnMore(summary) && <ExtraWordsButton summary={summary} onAdded={() => void navigate('/study')} />}
        </div>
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
  const isFewerNewWords = summary.newInRound > 0 && summary.introducedToday - summary.knownToday + summary.newInRound <= summary.newGoal && summary.newGoal < summary.newPerDay
  return (
    <RoundHero
      opening={describeReturn(summary)}
      reviews={summary.reviewsInRound}
      newWords={summary.newInRound}
      toRecall={summary.toRecall}
      steps={stepsInRound(summary)}
      done={summary.introducedToday + recalledToday}
      {...round}
    >
      {dayStart && <p>{dayStart}</p>}
      {summary.newInRound > 0 && <PagesInBook pages={summary.newPages} />}
      {summary.reviewsDue > summary.reviewsInRound && (
        <p>
          {summary.reviewsInRound > 0 && '先複習最容易忘的。'}
          {describeCatchingUp(summary)}
        </p>
      )}
      {isFewerNewWords && (
        <p>
          複習比較多，新單字從 {summary.newPerDay} 個減為 {summary.newGoal} 個。
        </p>
      )}
    </RoundHero>
  )
}

export function EpisodeAhead({ summary: { learnedThroughPage, newPerDay, extraWordsPaused } }: { summary: Summary }) {
  const { data: readings = [] } = useReadings()
  return <AwaitedEpisode readings={readings} learnedThroughPage={learnedThroughPage} newPerDay={extraWordsPaused ? 0 : newPerDay} />
}

export function FinishedRound({ title, pages, aside, children }: { title: string; pages?: number[]; aside?: ReactNode; children: ReactNode }) {
  return (
    <section ref={fieldAtTop} className={cn(heroClass, 'lg:grid lg:grid-cols-2 lg:gap-x-14')}>
      <div>
        <DoneTitle>{title}</DoneTitle>
        <div className="mt-3 space-y-2 text-lg text-pretty">
          <PagesInBook pages={pages} />
          {children}
        </div>
      </div>
      <div className="text-lg text-pretty empty:hidden lg:*:mt-0 lg:*:border-t-0 lg:*:pt-0">{aside}</div>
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

export function ToStudy({ children }: { children: ReactNode }) {
  return (
    <Button asChild variant="outline" className="h-14 w-full text-lg sm:w-56">
      <Link to="/study" onClick={({ currentTarget }) => rememberField(currentTarget.closest('section'))}>{children}</Link>
    </Button>
  )
}

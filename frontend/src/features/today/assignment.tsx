import type { ReactNode } from 'react'
import { BookOpen, Check } from 'lucide-react'
import { Link, useNavigate } from 'react-router'
import { ExtraWordsButton } from '@/components/extra-words-button'
import { Button } from '@/components/ui/button'
import { describeDayStart } from '@/lib/kept-today'
import { describePages } from '@/lib/pages'
import { canLearnMore, describeBacklog, describeCatchingUp, describeLaterReviews, describeReturn, inRound, reviewsTomorrow, stepsInRound, type Summary } from '@/lib/summary'
import { PracticeOffer } from './practice-offer'
import { RoundHero } from './round-hero'

export function Assignment({ summary }: { summary: Summary }) {
  const navigate = useNavigate()
  const total = inRound(summary)
  const started = summary.introducedToday + summary.reviewedToday > 0
  const recalledToday = summary.reviewedToday - summary.knownToday
  const dayStart = describeDayStart(summary.days.at(-2)?.active === true)
  if (total === 0) {
    return (
      <FinishedRound title={started ? '今天的份做完了' : '今天沒有要學的'} pages={summary.pagesToday}>
        <p>
          {summary.dueTomorrow > 0 ? `明天複習 ${reviewsTomorrow(summary)} 個。` : '學過的單字快忘記時會再出現。'}
          {summary.dueTomorrow > 0 && describeLaterReviews(summary)}
        </p>
        {dayStart && <p>{dayStart}</p>}
        {canLearnMore(summary) && (
          <div className="pt-4">
            <ExtraWordsButton summary={summary} onAdded={() => void navigate('/study')} />
          </div>
        )}
        <PracticeOffer summary={summary} />
      </FinishedRound>
    )
  }
  if (summary.roundFinished) {
    return (
      <FinishedRound title="今天的一輪做完了">
        <p>{describeBacklog(summary)}</p>
        {dayStart && <p>{dayStart}</p>}
        <div className="flex flex-col gap-3 pt-4 sm:flex-row">
          <ToStudy>再複習 {summary.reviewsInRound} 個</ToStudy>
          {canLearnMore(summary) && <ExtraWordsButton summary={summary} onAdded={() => void navigate('/study')} />}
        </div>
        <PracticeOffer summary={summary} />
      </FinishedRound>
    )
  }
  if (summary.extraRound) {
    const hasSeen = summary.toRecall + summary.reviewsInRound > 0
    return (
      <FinishedRound title="今天的份做完了">
        {hasSeen && <p>多學的還剩 {stepsInRound(summary)} 步，不做的明天會再問。</p>}
        <div className="pt-4">
          <ToStudy>{hasSeen ? '接著學' : `學加的 ${summary.newInRound} 個新單字`}</ToStudy>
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

export function FinishedRound({ title, pages, children }: { title: string; pages?: number[]; children: ReactNode }) {
  return (
    <section className="bg-field px-5 py-7 sm:px-8 sm:py-9">
      <h1 className="flex items-start gap-3 text-3xl leading-snug font-bold">
        <span aria-hidden className="mt-1 grid size-9 shrink-0 place-items-center rounded-full bg-foreground text-background">
          <Check className="size-6" strokeWidth={3} />
        </span>
        {title}
      </h1>
      <div className="mt-3 space-y-2 text-lg">
        <PagesInBook pages={pages} />
        {children}
      </div>
    </section>
  )
}

function PagesInBook({ pages = [] }: { pages?: number[] }) {
  if (pages.length === 0) return null
  return (
    <p className="flex items-start gap-2">
      <BookOpen aria-hidden className="mt-1 size-5 shrink-0" />
      <span>新單字在書本{describePages(pages)}</span>
    </p>
  )
}

export function ToStudy({ children }: { children: ReactNode }) {
  return (
    <Button asChild variant="outline" className="h-14 w-full text-lg sm:w-56">
      <Link to="/study">{children}</Link>
    </Button>
  )
}

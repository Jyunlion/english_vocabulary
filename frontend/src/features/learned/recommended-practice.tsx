import { ChevronRight } from 'lucide-react'
import { Link } from 'react-router'
import { fromLearned } from '@/features/book/api'
import { firstNotPassed, usePassedOffers, usePracticeOffers, type Offer } from '@/features/today/practice-offers'
import type { Summary } from '@/lib/summary'
import { practicesToday } from './kept-practice'

const readingOffers = ['episode', 'work-reading']

export const recommendedPlace = 'mb-6 min-h-24 bg-primary lg:min-h-[6.8125rem]'

type RecommendedProps = { summary: Summary; titles: Record<string, string>; fallback: Offer }

export function RecommendedPractice({ summary, titles, fallback }: RecommendedProps) {
  const offers = usePracticeOffers(summary, { showsCopies: true })
  const passed = usePassedOffers()
  const offer = startedPractice(titles) ?? (offers && (firstNotPassed(offers.filter(({ name }) => !readingOffers.includes(name)), passed) ?? fallback))
  if (!offer) return <div className={recommendedPlace} />
  return (
    <Link to={offer.to} state={fromLearned} className="mb-6 flex min-h-24 lg:min-h-[6.8125rem] items-center gap-3 bg-primary px-5 py-4 text-primary-foreground outline-none hover:bg-primary/90 focus-visible:ring-[3px] focus-visible:ring-ring/50">
      <span className="min-w-0 flex-1">
        <span className="block text-2xl leading-tight font-bold">{offer.action}</span>
        <span className="mt-1.5 block leading-snug">{offer.lead}</span>
      </span>
      <ChevronRight aria-hidden className="size-7 shrink-0" />
    </Link>
  )
}

function startedPractice(titles: Record<string, string>): Offer | undefined {
  const started = practicesToday().findLast(({ chosen, left }) => left > 0 && titles[chosen] !== undefined)
  return started && { name: started.chosen, lead: titles[started.chosen], action: `接著練，還剩 ${started.left} 個`, to: `/practice/${started.chosen}` }
}

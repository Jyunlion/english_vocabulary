import { useState } from 'react'
import { Link } from 'react-router'
import { Button } from '@/components/ui/button'
import { fromToday } from '@/features/book/api'
import type { Summary } from '@/lib/summary'
import { afterPassingOffer, firstNotPassed, keepPassedOffers, passedOffers, usePracticeOffers } from './practice-offers'

export function PracticeOffer({ summary }: { summary: Summary }) {
  const offers = usePracticeOffers(summary)
  const [passed, setPassed] = useState(passedOffers)

  if (!offers) return <div className="mt-7 min-h-48" />
  const offer = firstNotPassed(offers, passed)
  if (!offer) return null

  function pass(name: string) {
    const later = afterPassingOffer(offers ?? [], passed, name)
    keepPassedOffers(later)
    setPassed(later)
  }

  return (
    <div className="mt-7 border-t border-foreground/20 pt-5">
      <h2 className="font-bold">還有時間的話</h2>
      <p className="mt-1">{offer.lead}</p>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <Button asChild variant="outline" className="h-auto min-h-12 max-w-full px-6 py-2 text-base whitespace-normal">
          <Link to={offer.to} state={fromToday}>
            {offer.action}
          </Link>
        </Button>
        {offers.length > 1 && (
          <Button variant="ghost" className="h-12 text-base" onClick={() => pass(offer.name)}>
            換一種練習
          </Button>
        )}
        {offers.length > 1 && (
          <Button asChild variant="ghost" className="h-12 text-base">
            <Link to="/learned" state={{ opensKinds: true }}>
              看全部的練習
            </Link>
          </Button>
        )}
      </div>
    </div>
  )
}

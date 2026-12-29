import { LayoutList, RefreshCw } from 'lucide-react'
import { Link } from 'react-router'
import { NextLink } from '@/components/next-link'
import { Button } from '@/components/ui/button'
import { fromToday } from '@/features/book/api'
import type { Summary } from '@/lib/summary'
import { cn } from '@/lib/utils'
import { afterPassingOffer, firstNotPassed, keepPassedOffers, usePassedOffers, usePracticeOffers } from './practice-offers'

export function PracticeOffer({ summary, isOnField = true }: { summary: Summary; isOnField?: boolean }) {
  const offers = usePracticeOffers(summary)
  const passed = usePassedOffers()

  if (!offers) return <div className={cn('min-h-36', isOnField && 'mt-7 min-h-48')} />
  const offer = firstNotPassed(offers, passed)
  if (!offer) return null

  function pass(name: string) {
    keepPassedOffers(afterPassingOffer(offers ?? [], passed, name))
  }

  return (
    <div className={cn(isOnField && 'mt-7 border-t border-foreground/20 pt-5')}>
      <h2 className="font-bold">還有時間的話</h2>
      <NextLink to={offer.to} state={{ ...fromToday, ...offer.state }} action={offer.action} lead={offer.lead} isOnField={isOnField} className="mt-2" />
      {offers.length > 1 && (
        <div className="mt-2 -ml-3 flex flex-wrap">
          <Button variant="ghost" className="h-12 text-base" onClick={() => pass(offer.name)}>
            <RefreshCw aria-hidden className="size-4.5" />
            推薦別的
          </Button>
          <Button asChild variant="ghost" className="h-12 text-base">
            <Link to="/learned" state={{ opensKinds: true }}>
              <LayoutList aria-hidden className="size-5" />
              看全部的練習
            </Link>
          </Button>
        </div>
      )}
    </div>
  )
}

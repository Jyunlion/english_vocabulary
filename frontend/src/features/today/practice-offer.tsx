import { ChevronRight, LayoutList, RefreshCw } from 'lucide-react'
import { Link } from 'react-router'
import { Button } from '@/components/ui/button'
import { fromToday } from '@/features/book/api'
import type { Summary } from '@/lib/summary'
import { cn } from '@/lib/utils'
import { afterPassingOffer, firstNotPassed, keepPassedOffers, usePassedOffers, usePracticeOffers } from './practice-offers'

export function PracticeOffer({ summary, isOnField = true }: { summary: Summary; isOnField?: boolean }) {
  const offers = usePracticeOffers(summary)
  const passed = usePassedOffers()

  if (!offers) return <div className="mt-7 min-h-48" />
  const offer = firstNotPassed(offers, passed)
  if (!offer) return null

  function pass(name: string) {
    keepPassedOffers(afterPassingOffer(offers ?? [], passed, name))
  }

  return (
    <div className={cn('mt-7', isOnField && 'border-t border-foreground/20 pt-5')}>
      <h2 className="font-bold">還有時間的話</h2>
      <Link to={offer.to} state={fromToday} className={cn('mt-2 flex min-h-16 items-center gap-3 px-4 py-3 outline-none hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring/50', isOnField ? 'bg-background' : 'bg-field')}>
        <span className="flex-1">
          <span className="block text-xl font-bold">{offer.action}</span>
          <span className="block text-base">{offer.lead}</span>
        </span>
        <ChevronRight aria-hidden className="size-5 shrink-0" />
      </Link>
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

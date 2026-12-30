import { ListChecks } from 'lucide-react'
import { useNavigate } from 'react-router'
import { ExtraWordsButton } from '@/components/extra-words-button'
import { RowLink } from '@/components/row-link'
import { canLearnMore, inRound, type Summary } from '@/lib/summary'
import { PagesInBook, ToStudy } from './assignment'
import { NextReading } from './next-reading'
import { PracticeOffer } from './practice-offer'

const manyKnown = 3

export function MoreToDo({ summary }: { summary: Summary }) {
  const navigate = useNavigate()
  const { reviewsInRound, knownToday, notIntroduced, pagesToday } = summary
  const hasAnotherRound = inRound(summary) > 0
  return (
    <section className="space-y-5 has-[>h2:only-child]:hidden">
      <h2 className="text-lg font-bold">還有時間的話</h2>
      <PracticeOffer summary={summary} />
      <NextReading summary={summary} />
      {(hasAnotherRound || canLearnMore(summary)) && (
        <div className="flex flex-wrap gap-3">
          {hasAnotherRound && <ToStudy className="h-auto min-h-12 w-auto flex-1 basis-36 px-3 py-2 text-base whitespace-normal sm:w-auto">{reviewsInRound > 0 ? `再複習 ${reviewsInRound} 個` : '再做一輪'}</ToStudy>}
          {canLearnMore(summary) && <ExtraWordsButton summary={summary} onAdded={() => void navigate('/study')} />}
        </div>
      )}
      <PagesInBook pages={pagesToday} />
      {knownToday >= manyKnown && notIntroduced > 0 && (
        <RowLink to="/book/known" Icon={ListChecks} className="border-t">
          一次挑出早就會的單字
        </RowLink>
      )}
    </section>
  )
}

import { Link } from 'react-router'
import { Button } from '@/components/ui/button'
import type { ListedAffix } from '@/features/book/api'
import { affixRound } from './affix-practice'
import { practiceLeft } from './kept-practice'

export function AffixPracticeLink({ affixes }: { affixes: ListedAffix[] }) {
  const left = practiceLeft('affixes')
  const round = affixRound(affixes).length
  if (left + round === 0) return null
  return (
    <div className="mt-6">
      <Button asChild className="h-auto min-h-12 py-2 text-base whitespace-normal">
        <Link to="/practice/affixes">{left > 0 ? `接著練，還剩 ${left} 個` : `練習學過的 ${round} 個`}</Link>
      </Button>
    </div>
  )
}

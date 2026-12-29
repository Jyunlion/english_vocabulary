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
    <Button asChild className="h-12 text-base">
      <Link to="/practice/affixes">{left > 0 ? `接著練 ${left} 個` : `練習 ${round} 個`}</Link>
    </Button>
  )
}

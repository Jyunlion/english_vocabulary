import { Link } from 'react-router'
import { fromToday, useAffixes } from '@/features/book/api'
import { affixRound } from './affix-practice'
import { practiceLeft } from './kept-practice'

export function AffixesLink() {
  const { data = [] } = useAffixes()
  const round = affixRound(data).length
  if (round === 0 || practiceLeft('affixes') > 0) return null
  return (
    <p className="mt-5">
      考考自己學過的字首字根，
      <Link to="/practice/affixes" state={fromToday} className="inline-flex min-h-11 items-center font-bold underline underline-offset-4 outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">
        練 {round} 個
      </Link>
    </p>
  )
}

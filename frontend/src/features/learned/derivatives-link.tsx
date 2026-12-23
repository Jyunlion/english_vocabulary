import { Link } from 'react-router'
import { fromToday } from '@/features/book/api'
import { useOutbox } from '@/lib/outbox'
import { useDerivatives } from './api'
import { practiceLeft } from './kept-practice'

export function DerivativesLink() {
  const { waiting } = useOutbox()
  const { data } = useDerivatives(waiting === 0)
  if (!data || data.derivatives.length === 0 || practiceLeft('derivatives') > 0) return null
  return (
    <p className="mt-5">
      學過的單字還附了衍生字，
      <Link to="/practice/derivatives" state={fromToday} className="inline-flex min-h-11 items-center font-bold underline underline-offset-4 outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">
        練還沒記得的 {data.derivatives.length} 個
      </Link>
    </p>
  )
}

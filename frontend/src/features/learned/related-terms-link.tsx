import { Link } from 'react-router'
import { fromToday } from '@/features/book/api'
import { useOutbox } from '@/lib/outbox'
import { useRelatedTerms } from './api'
import { practiceLeft, wasPractised } from './kept-practice'

export function RelatedTermsLink() {
  const { waiting } = useOutbox()
  const { data } = useRelatedTerms(waiting === 0)
  if (!data || data.related.length === 0 || practiceLeft('related') > 0) return null
  return (
    <p className="mt-5">
      {wasPractised('related') ? '還沒記得的衍生字和同義字還有' : '學過的單字還附了衍生字和同義字'}{data.waiting > data.related.length && `，有 ${data.waiting} 個可以練`}，
      <Link to="/practice/related" state={fromToday} className="inline-flex min-h-11 items-center font-bold underline underline-offset-4 outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">
        {data.waiting > data.related.length ? '先練' : '練這'} {data.related.length} 個
      </Link>
    </p>
  )
}

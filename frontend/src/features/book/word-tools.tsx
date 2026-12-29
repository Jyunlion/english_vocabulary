import { Bookmark, CheckSquare, Clock, Table2 } from 'lucide-react'
import { RowLink } from '@/components/row-link'
import { keptSummary, useSummary } from '@/lib/summary'
import { useAffixes, usePostponedWords } from './api'
import { useKeptSentences } from './kept-sentences'

export function WordTools() {
  const { data: summary = keptSummary() } = useSummary()
  const { data: affixes = [] } = useAffixes()
  const { data: kept = [] } = useKeptSentences()
  const { data: postponed = [] } = usePostponedWords()
  const canPick = (summary?.notIntroduced ?? 0) > 0
  if (!canPick && affixes.length + postponed.length + kept.length === 0) return null
  return (
    <div className="mb-10 border-t">
      {affixes.length > 0 && (
        <RowLink to="/affixes" Icon={Table2} figure={`${affixes.length} 個`}>
          字首字根一覽表
        </RowLink>
      )}
      {canPick && (
        <RowLink to="/book/known" Icon={CheckSquare}>
          挑出早就會的單字
        </RowLink>
      )}
      {postponed.length > 0 && (
        <RowLink to="/book/postponed" Icon={Clock} figure={`${postponed.length} 個`}>
          放到最後的單字
        </RowLink>
      )}
      {kept.length > 0 && (
        <RowLink to="/sentences" Icon={Bookmark} figure={`${kept.length} 句`}>
          留下來的句子
        </RowLink>
      )}
    </div>
  )
}

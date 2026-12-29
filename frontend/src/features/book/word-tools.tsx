import { Bookmark, CheckSquare, ChevronRight, Clock, Table2, type LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { keptSummary, useSummary } from '@/lib/summary'
import { useAffixes, usePostponedWords } from './api'
import { ToolsFrame } from './book-frame'
import { useKeptSentences } from './kept-sentences'

export function WordTools() {
  const { data: summary = keptSummary() } = useSummary()
  const { data: affixes = [], isLoading } = useAffixes()
  const { data: kept = [] } = useKeptSentences()
  const { data: postponed = [] } = usePostponedWords()
  const canPick = (summary?.notIntroduced ?? 0) > 0
  if (isLoading && canPick) return <ToolsFrame />
  if (!canPick && affixes.length + postponed.length + kept.length === 0) return null
  return (
    <div className="mb-6 grid grid-cols-2 pr-px pb-px sm:auto-cols-fr sm:grid-flow-col sm:grid-cols-none">
      {affixes.length > 0 && (
        <ToolLink to="/affixes" Icon={Table2} figure={`${affixes.length} 個`}>
          字首字根一覽表
        </ToolLink>
      )}
      {canPick && (
        <ToolLink to="/book/known" Icon={CheckSquare}>
          <span className="break-keep">
            挑出早就會的
            <wbr />
            單字
          </span>
        </ToolLink>
      )}
      {kept.length > 0 && (
        <ToolLink to="/sentences" Icon={Bookmark} figure={`${kept.length} 句`}>
          留下來的句子
        </ToolLink>
      )}
      {postponed.length > 0 && (
        <ToolLink to="/book/postponed" Icon={Clock} figure={`${postponed.length} 個`}>
          放到最後的單字
        </ToolLink>
      )}
    </div>
  )
}

function ToolLink({ to, Icon, figure, children }: { to: string; Icon: LucideIcon; figure?: string; children: ReactNode }) {
  return (
    <Link
      to={to}
      className="-mr-px -mb-px grid min-h-16 grid-cols-[1fr_auto] content-center items-center gap-x-1 border px-2.5 py-2 outline-none last:odd:col-span-2 hover:bg-muted focus-visible:z-10 focus-visible:ring-[3px] focus-visible:ring-ring/50 sm:last:odd:col-span-1"
    >
      <span className="col-span-2 text-[0.9375rem] text-balance">{children}</span>
      <span className="flex h-5 items-center gap-2 text-sm text-muted-foreground tabular-nums">
        <Icon aria-hidden className="size-4 shrink-0 text-foreground" />
        {figure}
      </span>
      <ChevronRight aria-hidden className="size-4" />
    </Link>
  )
}

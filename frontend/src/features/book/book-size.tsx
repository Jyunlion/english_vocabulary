import type { ReactNode } from 'react'
import { ChevronDown } from 'lucide-react'
import type { TermCounts } from '@/features/learned/api'

export function BookSize({ wordCount, repeatsLeft, terms }: { wordCount: number; repeatsLeft: number; terms: TermCounts }) {
  const { headwords, derivatives, synonyms } = terms.size
  return (
    <details className="group/fold border-b">
      <summary className="flex min-h-14 cursor-pointer list-none items-center gap-3 outline-none hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring/50">
        <h3 className="flex-1 group-open/fold:font-bold">書裡有幾個字</h3>
        <span className="text-muted-foreground">{counted(headwords + derivatives + synonyms)} 個</span>
        <ChevronDown aria-hidden className="size-5 shrink-0 group-open/fold:rotate-180" />
      </summary>
      <dl className="mt-2 mb-5 ml-4 space-y-5">
        <Kind name="主要單字" count={headwords}>
          每天學新的
          {wordCount > headwords && `，重複出現的也算進度，共 ${counted(wordCount)} 個`}
          {repeatsLeft > 0 && `（還沒學的有 ${counted(repeatsLeft)} 個重複）`}
        </Kind>
        {derivatives > 0 && (
          <Kind name="衍生字" count={derivatives}>
            學過主要單字後接著練
          </Kind>
        )}
        {synonyms > 0 && (
          <Kind name="同義字" count={synonyms}>
            學過主要單字後接著練
          </Kind>
        )}
      </dl>
      {terms.remembered > 0 && <p className="mb-5 ml-4">記得的衍生字、同義字 {counted(terms.remembered)} 個</p>}
    </details>
  )
}

function Kind({ name, count, children }: { name: string; count: number; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[5.5rem_1fr] items-baseline gap-x-4">
      <dt className="row-span-2 text-2xl font-bold tabular-nums">{counted(count)}</dt>
      <dd className="font-bold">{name}</dd>
      <dd className="text-muted-foreground">{children}</dd>
    </div>
  )
}

function counted(count: number) {
  return count.toLocaleString('en-US')
}

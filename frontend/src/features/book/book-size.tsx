import { ChevronDown } from 'lucide-react'
import type { TermCounts } from '@/features/learned/api'

export function BookSize({ wordCount, repeatsLeft, terms }: { wordCount: number; repeatsLeft: number; terms: TermCounts }) {
  const { headwords, derivatives, synonyms } = terms.size
  return (
    <details className="group/fold mb-8 border-y">
      <summary className="flex min-h-14 cursor-pointer list-none items-center gap-3 outline-none hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring/50">
        <span className="flex-1 text-lg group-open/fold:font-bold">主要單字、衍生字和同義字怎麼學</span>
        <ChevronDown aria-hidden className="size-5 shrink-0 group-open/fold:rotate-180" />
      </summary>
      <dl className="mt-3 mb-5 ml-4 space-y-4">
        <div>
          <dt className="font-bold">主要單字 {counted(headwords)} 個</dt>
          <dd>
            每天學新的，之後會安排複習。
            {wordCount > headwords && `有些字在書裡出現兩次以上，所以進度算 ${counted(wordCount)} 個。`}
            {repeatsLeft > 0 && `還沒學的裡面有 ${counted(repeatsLeft)} 個是這種重複的字。`}
          </dd>
        </div>
        {derivatives + synonyms > 0 && (
          <div>
            <dt className="font-bold">
              衍生字 {counted(derivatives)} 個，同義字 {counted(synonyms)} 個
            </dt>
            <dd>寫在主要單字的說明裡，學過那個單字後，每天做完可以接著練。{terms.remembered > 0 && `已經記得 ${counted(terms.remembered)} 個。`}</dd>
          </div>
        )}
      </dl>
    </details>
  )
}

function counted(count: number) {
  return count.toLocaleString('en-US')
}

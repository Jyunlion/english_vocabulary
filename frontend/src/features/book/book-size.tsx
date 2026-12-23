import { ChevronDown } from 'lucide-react'
import { useDerivatives } from '@/features/learned/api'

export function BookSize({ wordCount }: { wordCount: number }) {
  const { data } = useDerivatives()
  if (!data) return null
  const { headwords, derivatives, synonyms } = data.size
  return (
    <details className="group/fold mb-8 border-y">
      <summary className="flex min-h-14 cursor-pointer list-none items-center gap-3 outline-none hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring/50">
        <span className="flex-1 text-lg group-open/fold:font-bold">書裡的 {counted(headwords + derivatives + synonyms)} 個字怎麼學</span>
        <ChevronDown aria-hidden className="size-5 shrink-0 group-open/fold:rotate-180" />
      </summary>
      <dl className="mt-3 mb-5 ml-4 space-y-4">
        <div>
          <dt className="font-bold">主要單字 {counted(headwords)} 個</dt>
          <dd>
            每天學新的，之後會安排複習。
            {wordCount > headwords && `有些字在書裡出現兩次以上，所以進度算 ${counted(wordCount)} 個。`}
          </dd>
        </div>
        {derivatives > 0 && (
          <div>
            <dt className="font-bold">衍生字 {counted(derivatives)} 個</dt>
            <dd>寫在主要單字的說明裡，學過那個單字後就可以練。已經記得 {counted(data.remembered)} 個。</dd>
          </div>
        )}
        {synonyms > 0 && (
          <div>
            <dt className="font-bold">同義字和反義字 {counted(synonyms)} 個</dt>
            <dd>寫在主要單字的說明裡對照著看，不出題。</dd>
          </div>
        )}
      </dl>
    </details>
  )
}

function counted(count: number) {
  return count.toLocaleString('en-US')
}

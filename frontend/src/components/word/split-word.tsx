import { useSplitWord } from '@/lib/split-words'
import { WordParts } from './word-parts'

export function SplitWord({ word }: { word: string }) {
  const split = useSplitWord(word)
  if (!split) return null
  return (
    <div className="border-t py-4">
      <h3 className="mb-3 text-base">
        把 <strong lang="en">{split.headword}</strong> 拆開來看：
      </h3>
      <WordParts parts={split.parts} headword={split.headword} />
      <p className="mt-3 leading-relaxed">{split.origin}</p>
    </div>
  )
}

import { AffixSample } from '@/components/word/affix-sample'
import type { Word } from '@/lib/book'

export function AffixDetail({ word: { senses, listedAffix } }: { word: Word }) {
  if (!listedAffix) return null
  return (
    <div>
      <p className="text-xl font-bold">{senses.map(({ meaning }) => meaning).join('；')}</p>
      <AffixExplanation affix={listedAffix} />
    </div>
  )
}

export function AffixExplanation({ affix: { variants, meaning, sample } }: { affix: NonNullable<Word['listedAffix']> }) {
  return (
    <div>
      <p lang="en" className="mt-1 text-lg">
        {meaning}
      </p>
      {variants.length > 0 && (
        <p className="mt-1 text-muted-foreground">
          也會寫成 <span lang="en">{variants.join(', ')}</span>
        </p>
      )}
      <AffixSample sample={sample} />
    </div>
  )
}

import { WordPartsGuide } from '@/components/word/word-parts-guide'
import { affixColor, type Section } from '@/lib/book'
import { cn } from '@/lib/utils'
import type { Introduction } from './session'

const partNames: Record<number, string> = { 1: '字首', 2: '字根', 3: '字首', 4: '字根' }

type Props = { section: Section; introduction: Introduction }

export function AffixIntroduction({ section: { part, affix, variants, meaning }, introduction: { translation, wordCount } }: Props) {
  return (
    <div className="px-5 pb-6 sm:px-8">
      <p className="text-muted-foreground">
        從這裡開始學新的{partNames[part]}，共 {wordCount} 個單字
      </p>
      <p className="mt-1 text-lg">
        <span lang="en" className={cn('mr-3 text-2xl font-bold', affixColor(part))}>
          {affix}
        </span>
        {translation && <span className="mr-2">{translation}</span>}
        <span lang="en">{meaning}</span>
      </p>
      {variants.length > 0 && (
        <p className="mt-1">
          也寫成{' '}
          <span lang="en" className="font-bold">
            {variants.join(', ')}
          </span>
        </p>
      )}
      <div className="mt-2">
        <WordPartsGuide opens="first-time" />
      </div>
    </div>
  )
}

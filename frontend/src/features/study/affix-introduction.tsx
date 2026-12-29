import { affixColor, type Section } from '@/lib/book'
import { cn } from '@/lib/utils'
import type { Introduction } from './session'

const partNames: Record<number, string> = { 1: '字首', 2: '字根', 3: '字首', 4: '字根' }

type Props = { section: Section; introduction: Introduction }

export function AffixIntroduction({ section: { part, affix, variants, meaning }, introduction: { translation, wordCount } }: Props) {
  return (
    <div className="px-5 pb-4 sideways:flex sideways:flex-wrap sideways:items-baseline sideways:gap-x-4 sideways:pb-2 sm:px-8">
      <p className="flex items-center gap-3">
        <span className="bg-foreground px-2 py-0.5 text-sm font-bold text-background">新{partNames[part]}</span>
        <span className="text-muted-foreground">{wordCount} 個單字</span>
      </p>
      <p className="mt-2 text-lg sideways:mt-0">
        <span lang="en" className={cn('mr-3 text-4xl leading-tight font-bold sideways:text-lg', affixColor(part))}>
          {affix}
        </span>
        {translation && <span className="mr-2">{translation}</span>}
        <span lang="en">{meaning}</span>
      </p>
      {variants.length > 0 && (
        <p className="mt-1 sideways:mt-0">
          也寫成{' '}
          <span lang="en" className="font-bold">
            {variants.join(', ')}
          </span>
        </p>
      )}
    </div>
  )
}

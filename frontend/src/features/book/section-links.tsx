import { ChevronRight } from 'lucide-react'
import { Link } from 'react-router'
import { ProgressFigure } from '@/components/progress-figure'
import { affixColor } from '@/lib/book'
import { cn } from '@/lib/utils'
import { useAffixes, type SectionProgress } from './api'

export function SectionLinks({ sections, showsGroup = false, isNested = false }: { sections: SectionProgress[]; showsGroup?: boolean; isNested?: boolean }) {
  const { data: affixes } = useAffixes()
  const translations = new Map(affixes?.map(({ affix, translation }) => [affix, translation]))
  return (
    <ul className={cn(isNested ? '@container lg:grid lg:grid-cols-2 lg:gap-x-14' : 'border-t')}>
      {sections.map((section) => (
        <li key={section.id} className="border-b last:border-b-0">
          <Link
            to={`/book/${section.id}`}
            className={cn('grid grid-cols-[1fr_auto_auto] items-center @max-[16rem]:grid-cols-[1fr_auto] gap-x-3 gap-y-2 outline-none hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring/50', isNested ? 'py-3' : 'py-4')}
          >
            <span>
              <span lang="en" className={cn('mr-3 text-xl font-bold', affixColor(section.part))}>
                {section.affix}
              </span>
              <span lang="en">{section.meaning}</span>
              {translations.has(section.affix) && <span className="block">{translations.get(section.affix)}</span>}
              {showsGroup && (
                <span className="block text-muted-foreground">
                  Part {section.part}：{section.group}
                </span>
              )}
            </span>
            <span className="@max-[16rem]:row-start-2">
              <ProgressFigure spoken={`學過 ${section.learnedCount}，共 ${section.wordCount} 個`} done={section.learnedCount} total={section.wordCount} />
            </span>
            <ChevronRight aria-hidden className="size-5 shrink-0 @max-[16rem]:col-start-2 @max-[16rem]:row-span-2 @max-[16rem]:row-start-1" />
          </Link>
        </li>
      ))}
    </ul>
  )
}

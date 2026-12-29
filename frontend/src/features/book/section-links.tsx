import { ChevronRight } from 'lucide-react'
import { Link } from 'react-router'
import { ProgressFigure } from '@/components/progress-figure'
import { affixColor } from '@/lib/book'
import { cn } from '@/lib/utils'
import { useAffixes, type SectionProgress } from './api'

export function SectionLinks({ sections, showsGroup = false }: { sections: SectionProgress[]; showsGroup?: boolean }) {
  const { data: affixes } = useAffixes()
  const translations = new Map(affixes?.map(({ affix, translation }) => [affix, translation]))
  return (
    <ul className="border-t">
      {sections.map((section) => (
        <li key={section.id} className="border-b last:border-b-0">
          <Link
            to={`/book/${section.id}`}
            className="grid grid-cols-[1fr_auto_auto] items-center gap-x-3 gap-y-2 py-4 outline-none hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring/50"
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
            <ProgressFigure spoken={`學過 ${section.learnedCount}，共 ${section.wordCount} 個`} done={section.learnedCount} total={section.wordCount} />
            <ChevronRight aria-hidden className="size-5 shrink-0" />
          </Link>
        </li>
      ))}
    </ul>
  )
}

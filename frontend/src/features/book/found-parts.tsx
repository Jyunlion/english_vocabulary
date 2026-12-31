import type { ReactNode } from 'react'
import { ChevronRight } from 'lucide-react'
import { Link } from 'react-router'
import { DoneMark } from '@/components/done-mark'
import { affixColor } from '@/lib/book'
import { cn } from '@/lib/utils'
import { useAffixes, type SectionProgress } from './api'
import { groupKey, groupLink, spokenProgress, tileLabel, type Group, type Progress } from './groups'

export function FoundParts({ groups, sections }: { groups: Group[]; sections: SectionProgress[] }) {
  const { data: affixes = [] } = useAffixes()
  const translations = new Map(affixes.map(({ affix, translation }) => [affix, translation]))
  return (
    <section className="mb-6">
      <h2 className="sr-only">字首、字根、字尾</h2>
      <ul className="grid grid-cols-[repeat(auto-fit,minmax(min(9.5rem,100%),1fr))] pr-px pb-px">
        {groups.map((group) => (
          <PartTile key={groupKey(group)} to={groupLink({ part: group.part, group: group.title })} place={`Part ${group.part}，${group.sections.length} 組`} progress={group} className="max-sm:col-span-full">
            <b className="text-lg leading-snug">{group.title}</b>
          </PartTile>
        ))}
        {sections.map((section) => (
          <PartTile key={section.id} to={`/book/${section.id}`} place={`Part ${section.part} ${tileLabel(section.group).name}`} progress={section}>
            <b lang="en" className={cn('mr-2 text-xl leading-snug', affixColor(section.part))}>
              {section.affix}
            </b>
            <span lang={translations.has(section.affix) ? undefined : 'en'} className="inline-block">
              {translations.get(section.affix) ?? section.meaning}
            </span>
          </PartTile>
        ))}
      </ul>
    </section>
  )
}

function PartTile({ to, place, progress, className, children }: { to: string; place: string; progress: Progress; className?: string; children: ReactNode }) {
  const { learnedCount, wordCount } = progress
  return (
    <li className={cn('grid', className)}>
      <Link to={to} className="relative isolate -mr-px -mb-px flex min-h-14 items-center gap-2 border px-3 py-1.5 outline-none hover:z-10 hover:border-foreground focus-visible:z-20 focus-visible:ring-[3px] focus-visible:ring-ring/50">
        <span aria-hidden className="absolute inset-y-0 left-0 -z-10 bg-field" style={{ width: `${(100 * learnedCount) / Math.max(1, wordCount)}%` }} />
        <span className="min-w-0 flex-1">
          <span className="block leading-snug">{children}</span>
          <span className="flex flex-wrap items-center gap-x-3 text-sm text-muted-foreground tabular-nums">
            {place}
            <span className="sr-only">，{spokenProgress(progress)}</span>
            <span aria-hidden>{learnedCount < wordCount ? `${learnedCount} / ${wordCount}` : wordCount}</span>
          </span>
        </span>
        {learnedCount >= wordCount && <DoneMark />}
        <ChevronRight aria-hidden className="size-5 shrink-0" />
      </Link>
    </li>
  )
}

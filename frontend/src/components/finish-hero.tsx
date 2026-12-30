import type { ReactNode, Ref } from 'react'
import { Check } from 'lucide-react'
import { cn } from '@/lib/utils'
import type { Figure } from './figures'
import { StatRow } from './stat-row'

type FinishHeroProps = { ref?: Ref<HTMLHeadingElement>; title: string; spokenTitle?: string; figures: Figure[]; spoken?: string; fillsScreen?: boolean; children?: ReactNode }

export function FinishHero({ ref, title, spokenTitle, figures, spoken = '', fillsScreen = false, children }: FinishHeroProps) {
  return (
    <section className={cn('@container flex flex-col bg-field px-5 pt-[clamp(0.75rem,4dvh,2.5rem)] pb-[clamp(1.25rem,4dvh,2.5rem)] sm:px-8', fillsScreen && 'flex-1 before:flex-2 after:flex-3')}>
      <h1 ref={ref} tabIndex={-1} className="font-bold outline-none short:flex short:items-center short:gap-3 sideways:gap-4">
        <span aria-hidden className="finish-tick grid size-14 shrink-0 place-items-center rounded-full bg-foreground text-background short:size-11">
          <Check className="size-9 short:size-7" strokeWidth={3} />
        </span>
        {spokenTitle && <span className="sr-only">{spokenTitle}</span>}
        <span aria-hidden={spokenTitle ? true : undefined} className="mt-4 block text-[min(12cqi,3.5rem)] leading-tight text-balance short:mt-0 short:text-[min(10cqi,2.25rem)] sideways:text-4xl">
          {title}
        </span>
      </h1>
      {figures.length > 0 && <StatRow isLarge spoken={spoken} figures={figures} className="mt-7 short:mt-4" />}
      {children}
    </section>
  )
}

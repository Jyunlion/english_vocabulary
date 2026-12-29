import type { CSSProperties, Ref } from 'react'
import { DoneTitle } from '@/components/done-title'
import type { Figure } from '@/components/figures'
import { cn } from '@/lib/utils'

type FinishedHeroProps = { ref?: Ref<HTMLHeadingElement>; title: string; figures: (Figure & { phrase: string })[]; spoken: string; fillsScreen: boolean }

export function FinishedHero({ ref, title, figures, spoken, fillsScreen }: FinishedHeroProps) {
  const [biggest, ...others] = figures
  return (
    <section className={cn('@container flex flex-col bg-field px-5 py-[clamp(1rem,4dvh,2.5rem)] sm:px-8', biggest && 'min-h-[58dvh] sideways:min-h-0', fillsScreen && 'flex-1')}>
      <DoneTitle ref={ref}>{title}</DoneTitle>
      {biggest && (
        <>
          <p className="sr-only">{spoken}</p>
          <div aria-hidden className="finish-count my-auto origin-bottom-left py-4">
            <FilledCount count={biggest.count} />
            <span className="mt-5 block text-2xl font-bold sideways:mt-1 sideways:text-xl">{biggest.phrase}</span>
          </div>
          {others.length > 0 && (
            <ul aria-hidden className="word-parts flex">
              {others.map(({ count, name }) => (
                <li key={name} className="word-part border-foreground/20">
                  <span className="block text-4xl leading-none font-bold tabular-nums">{count.toLocaleString('en-US')}</span>
                  <span className="mt-2 block">{name}</span>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </section>
  )
}

const digitEms = 0.66

function FilledCount({ count }: { count: number }) {
  const text = count.toLocaleString('en-US')
  return (
    <span className="block text-[min(calc(100cqi/var(--ems)),30dvh,16rem)] leading-[0.8] font-bold tracking-tighter tabular-nums" style={{ '--ems': text.length * digitEms } as CSSProperties}>
      {text}
    </span>
  )
}

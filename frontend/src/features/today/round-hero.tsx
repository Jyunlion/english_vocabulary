import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { Button } from '@/components/ui/button'
import { minutesFor } from '@/lib/pace'
import { rememberField } from '@/lib/growing-field'
import { useEnterToOpen } from '@/lib/shortcuts'
import { fieldAtTop } from '@/lib/screen-top'
import { cn } from '@/lib/utils'
import { heroClass } from './hero-class'

export type RoundNow = { reviews: number; newWords: number; toRecall: number; steps: number; done: number }

type RoundHeroProps = { reviews: number; newWords: number; toRecall?: number; steps: number; done?: number; opening?: string | null; children?: ReactNode }

export function RoundHero({ reviews, newWords, toRecall = 0, steps, done = 0, opening, children }: RoundHeroProps) {
  const spoken = [reviews > 0 && `複習 ${reviews} 個`, newWords > 0 && `學 ${newWords} 個新單字`, toRecall > 0 && `回想看過的 ${toRecall} 個`].filter(Boolean).join('，')
  const amounts = [
    { count: reviews, name: '複習' },
    { count: newWords, name: '新單字' },
    { count: toRecall, name: '再想一次' },
  ].filter(({ count }) => count > 0)
  return (
    <section ref={fieldAtTop} className={cn(heroClass, 'lg:grid lg:grid-cols-2 lg:items-center lg:gap-x-14')}>
      <div>
        {opening && <p className="mb-4 text-lg font-bold">{opening}</p>}
        <h1>
          <span className="sr-only">{spoken}</span>
          <Amounts amounts={amounts} />
        </h1>
        {done > 0 && (
          <p className="mt-5 flex items-center gap-3 font-bold">
            <progress aria-hidden className="book-progress flex-1" max={done + steps} value={done} />
            <span className="tabular-nums">做完 {done} 個</span>
          </p>
        )}
      </div>
      <div>
        <StartButton label={done > 0 ? '繼續' : '開始'} minutes={minutesFor(steps)} />
        <p className="sr-only">
          大約 {minutesFor(steps)} 分鐘。
        </p>
        <div className="mt-3 space-y-2 empty:hidden">{children}</div>
      </div>
    </section>
  )
}

function Amounts({ amounts }: { amounts: { count: number; name: string }[] }) {
  const isAlone = amounts.length === 1
  return (
    <span aria-hidden className="grid auto-cols-[minmax(max-content,1fr)] grid-flow-col">
      {amounts.map(({ count, name }) => (
        <span key={name} className={cn('not-first:border-l-2 not-first:border-foreground/20 not-first:pl-3 sm:not-first:pl-6', isAlone && 'flex items-end gap-3')}>
          <span className={cn('block leading-none font-bold tabular-nums', isAlone ? 'text-7xl lg:text-8xl' : 'text-[3.25rem] lg:text-6xl')}>{count}</span>
          <span className={cn('block leading-none', isAlone ? 'pb-2 text-xl' : 'mt-2')}>{name}</span>
        </span>
      ))}
    </span>
  )
}

function StartButton({ label, minutes }: { label: string; minutes: number }) {
  useEnterToOpen('/study')
  return (
    <Button asChild className="mt-5 h-16 w-full lg:mt-0 lg:h-18 justify-between px-6 text-xl">
      <Link to="/study" onClick={({ currentTarget }) => rememberField(currentTarget.closest('section'))} aria-keyshortcuts="Enter">
        {label}
        <span aria-hidden className="text-base font-normal tabular-nums">
          約 {minutes} 分鐘
        </span>
      </Link>
    </Button>
  )
}

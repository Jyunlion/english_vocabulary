import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { Button } from '@/components/ui/button'
import { minutesFor } from '@/lib/pace'
import { useEnterToOpen } from '@/lib/shortcuts'

type RoundHeroProps = { reviews: number; newWords: number; toRecall?: number; steps: number; done?: number; opening?: string | null; children?: ReactNode }

export function RoundHero({ reviews, newWords, toRecall = 0, steps, done = 0, opening, children }: RoundHeroProps) {
  const spoken = [reviews > 0 && `複習 ${reviews} 個`, newWords > 0 && `學 ${newWords} 個新單字`, toRecall > 0 && `回想看過的 ${toRecall} 個`].filter(Boolean).join('，')
  return (
    <section className="bg-field px-5 pt-7 pb-6 sm:px-8 sm:pt-9 sm:pb-8">
      {opening && <p className="mb-4 text-lg font-bold">{opening}</p>}
      <h1>
        <span className="sr-only">{spoken}</span>
        <span aria-hidden className="flex flex-wrap items-end gap-x-7 gap-y-2">
          {reviews > 0 && <Amount count={reviews} name="複習" />}
          {newWords > 0 && <Amount count={newWords} name="新單字" />}
          {toRecall > 0 && <Amount count={toRecall} name="再想一次" />}
        </span>
      </h1>
      {done > 0 && <progress aria-hidden className="book-progress mt-5" max={done + steps} value={done} />}
      <StartButton label={done > 0 ? '繼續' : '開始'} minutes={minutesFor(steps)} />
      <p className="sr-only">
        大約 {minutesFor(steps)} 分鐘。
      </p>
      <div className="mt-5 space-y-2 empty:hidden">{children}</div>
    </section>
  )
}

function Amount({ count, name }: { count: number; name: string }) {
  return (
    <span className="flex items-end gap-2">
      <span className="text-[3.25rem] leading-none font-bold tabular-nums">{count}</span>
      <span className="pb-1 text-lg leading-none">{name}</span>
    </span>
  )
}

function StartButton({ label, minutes }: { label: string; minutes: number }) {
  useEnterToOpen('/study')
  return (
    <Button asChild className="mt-6 h-16 w-full justify-between px-6 text-xl sm:w-80">
      <Link to="/study" aria-keyshortcuts="Enter">
        {label}
        <span aria-hidden className="text-base font-normal tabular-nums">
          約 {minutes} 分鐘
        </span>
      </Link>
    </Button>
  )
}

import { useState, type ReactNode } from 'react'
import { ArrowDown, ChevronDown } from 'lucide-react'
import { Link } from 'react-router'
import { Button } from '@/components/ui/button'
import { minutesFor } from '@/lib/pace'
import { rememberField } from '@/lib/growing-field'
import { useEnterToOpen } from '@/lib/shortcuts'
import { fieldAtTop } from '@/lib/screen-top'
import { cn } from '@/lib/utils'
import { heroClass } from './hero-class'

export type RoundNow = { reviews: number; newWords: number; toRecall: number; steps: number; done: number }

type RoundHeroProps = {
  reviews: number
  newWords: number
  toRecall?: number
  steps: number
  done?: number
  opening?: string | null
  laterReviews?: Explained
  usualNewWords?: Explained
  children?: ReactNode
}

type Explained = { count: number; reason: string }

type Amount = { count: number; name: string; mark?: ReactNode; reason?: string }

export function RoundHero({ reviews, newWords, toRecall = 0, steps, done = 0, opening, laterReviews, usualNewWords, children }: RoundHeroProps) {
  const isNewSeen = newWords === 0 && toRecall > 0
  const newToday = newWords + toRecall
  const spoken = [reviews > 0 && `複習 ${reviews} 個`, newWords > 0 && `學 ${newToday} 個新單字`, newWords > 0 && toRecall > 0 && `其中 ${toRecall} 個看過`, isNewSeen && `再想一次看過的新單字 ${toRecall} 個`].filter(Boolean).join('，')
  const amounts: Amount[] = [
    { count: reviews, name: '複習', ...(laterReviews && { mark: <ShareNow now={reviews} later={laterReviews.count} />, reason: laterReviews.reason }) },
    {
      count: newToday,
      name: '新單字',
      mark: (usualNewWords || toRecall > 0) && (
        <>
          {usualNewWords && <FewerThanUsual usual={usualNewWords.count} />}
          {toRecall > 0 && <span className={markLine}>{isNewSeen ? '看過，再想一次' : `其中 ${toRecall} 個看過`}</span>}
        </>
      ),
      reason: usualNewWords?.reason,
    },
  ].filter(({ count }) => count > 0)
  return (
    <section ref={fieldAtTop} className={cn(heroClass, 'lg:grid lg:grid-cols-2 lg:items-center lg:gap-x-14')}>
      <div>
        {opening && <p className="mb-4 text-lg font-bold">{opening}</p>}
        <h1 className="sr-only">{spoken}</h1>
        <Amounts amounts={amounts} />
        {done > 0 && (
          <progress aria-label="今天的份" aria-valuetext={`做了大約 ${Math.round((100 * done) / (done + steps))}%`} className="book-progress mt-5 block w-full" max={done + steps} value={done} />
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

function Amounts({ amounts }: { amounts: Amount[] }) {
  const [explained, setExplained] = useState<string>()
  const isAlone = amounts.length === 1
  const reason = amounts.find(({ name }) => name === explained)?.reason
  return (
    <div className="@container">
      <div className="grid auto-cols-[minmax(max-content,1fr)] grid-flow-col">
        {amounts.map((amount) => {
          const isOpen = amount.name === explained
          const column = cn('text-left not-first:border-l-2 not-first:border-foreground/20 not-first:pl-3 @max-[15rem]:not-first:pl-2 sm:not-first:pl-6', isAlone ? 'flex items-end gap-3' : 'flex flex-col justify-start')
          if (!amount.reason) {
            return (
              <div key={amount.name} aria-hidden className={column}>
                <AmountFigure {...amount} isAlone={isAlone} />
              </div>
            )
          }
          return (
            <button key={amount.name} type="button" aria-label={`${amount.name} ${amount.count} 個的原因`} aria-expanded={isOpen} className={cn(column, 'cursor-pointer outline-none hover:bg-background/50 focus-visible:ring-[3px] focus-visible:ring-ring/50')} onClick={() => setExplained(isOpen ? undefined : amount.name)}>
              <AmountFigure {...amount} isAlone={isAlone} isOpen={isOpen} />
            </button>
          )
        })}
      </div>
      {reason && (
        <p role="status" className="mt-3">
          {reason}
        </p>
      )}
    </div>
  )
}

function AmountFigure({ count, name, mark, reason, isAlone, isOpen }: Amount & { isAlone: boolean; isOpen?: boolean }) {
  return (
    <>
      <span className={cn('block leading-none font-bold tabular-nums', isAlone ? 'text-7xl lg:text-8xl' : 'text-[3.25rem] @max-[15rem]:text-[2.75rem] lg:text-6xl')}>{count}</span>
      <span className={cn('block', isAlone ? 'pb-2' : 'mt-2')}>
        <span className={cn('flex items-center gap-1 leading-none', isAlone && 'text-xl')}>
          {name}
          {reason && <ChevronDown aria-hidden className={cn('size-4 shrink-0 @max-[15rem]:size-3', isOpen && 'rotate-180')} />}
        </span>
        {mark}
      </span>
    </>
  )
}

const markLine = 'mt-2 flex items-center gap-1.5 text-sm @max-[15rem]:gap-0.5 @max-[15rem]:text-xs leading-none whitespace-nowrap tabular-nums'

function ShareNow({ now, later }: { now: number; later: number }) {
  return (
    <span className={markLine}>
      <span className="flex h-2 w-12 @max-[15rem]:w-8 shrink-0 gap-0.5">
        <span className="min-w-1 bg-foreground" style={{ flexGrow: now, flexBasis: 0 }} />
        <span className="min-w-1 bg-foreground/25" style={{ flexGrow: later, flexBasis: 0 }} />
      </span>
      之後 {later}
    </span>
  )
}

function FewerThanUsual({ usual }: { usual: number }) {
  return (
    <span className={markLine}>
      <ArrowDown aria-hidden className="size-4 shrink-0" />
      平常 {usual}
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

import type { ReactNode } from 'react'
import { Layers } from 'lucide-react'
import { cn } from '@/lib/utils'
import { SettingFold } from './setting-row'

export type Difference = { isMore: boolean; share: number; text?: string }
export type AmountChoice = { count: number; outcome?: string; backlog?: string; difference?: Difference; minutes: number }

type AmountChoicesProps = { name: string; title: string; heading?: string; choices: AmountChoice[]; chosen: number; startsOpen?: boolean; limit?: { from: number; notice: ReactNode }; onChange: (count: number) => void }

export function AmountChoices({ name, title, heading, choices, chosen, startsOpen, limit, onChange }: AmountChoicesProps) {
  const minutesNow = choices.find(({ count }) => count === chosen)?.minutes ?? 0
  const isCompared = limit !== undefined || choices.some(({ difference }) => difference)
  const isAlike = (count: number) => limit !== undefined && count > limit.from
  return (
    <SettingFold title={title} value={`${chosen} 個`} startsOpen={startsOpen}>
      <fieldset aria-label={title}>
        <div aria-hidden className={cn(columns, 'border-b pb-1 text-sm text-muted-foreground')}>
          <span />
          <span>{heading}</span>
          <span className="text-right whitespace-nowrap">每天最多</span>
        </div>
        {choices.map(({ count, outcome, backlog, difference, minutes }) => (
          <label
            key={count}
            className={cn(columns, 'min-h-12 cursor-pointer items-center border-b py-1.5 hover:bg-muted relative has-checked:bg-field has-checked:font-bold has-focus-visible:ring-[3px] has-focus-visible:ring-ring/50')}
          >
            <input
              type="radio"
              name={name}
              className="peer absolute inset-0 cursor-pointer opacity-0"
              aria-label={`${title} ${[`${count} 個`, outcome && `${spoken(outcome, heading)}`, difference?.text, backlog, `每天最多 ${minutes} 分鐘`].filter(Boolean).join('，')}`}
              checked={count === chosen}
              onChange={() => onChange(count)}
            />
            <span className="flex min-h-9 items-center justify-center border whitespace-nowrap tabular-nums peer-checked:border-primary peer-checked:bg-primary peer-checked:text-primary-foreground">{count} 個</span>
            <span className={cn('@container tabular-nums', limit && count >= limit.from && limitLine, limit?.from === count && 'mt-0 pt-0')}>
              {isAlike(count) ? <span className="text-muted-foreground">一樣</span> : outcome}
              {backlog && (
                <span className="flex items-start gap-1.5 text-sm font-normal">
                  <Layers aria-hidden className="mt-0.5 size-4 shrink-0" />
                  {backlog}
                </span>
              )}
              {!limit && isCompared && (difference || count === chosen) && <DifferenceBar difference={difference} />}
              {limit && difference && <DifferenceBar difference={difference} />}
            </span>
            <span className="text-right whitespace-nowrap tabular-nums">
              {minutes} 分鐘
              {isCompared && minutes !== minutesNow && <span className="block text-sm text-muted-foreground">{signed(minutes - minutesNow)}</span>}
            </span>
          </label>
        ))}
        {limit && (
          <div className={columns}>
            <div className="col-span-2 col-start-2 border-l-4 border-foreground pt-2 pl-3">{limit.notice}</div>
          </div>
        )}
      </fieldset>
    </SettingFold>
  )
}

function DifferenceBar({ difference }: { difference?: Difference }) {
  const isMore = difference?.isMore
  return (
    <span aria-hidden className="grid auto-rows-[1.25rem] grid-cols-2 items-center text-sm font-normal">
      <span className={cn('col-span-full col-start-1 row-start-1 h-full justify-self-center bg-foreground', difference ? 'w-px @max-[10.5rem]:row-start-2' : 'w-1')} />
      {difference && (
        <>
          <span className={cn('row-start-1 text-muted-foreground @max-[10.5rem]:col-span-full @max-[10.5rem]:px-0 @max-[10.5rem]:text-left', isMore ? 'col-start-1 pr-2 text-right' : 'col-start-2 pl-2 @max-[10.5rem]:col-start-1')}>{difference.text}</span>
          <span
            data-difference
            className={cn('row-start-1 h-2 bg-foreground @max-[10.5rem]:row-start-2', isMore ? 'col-start-2' : 'col-start-1 justify-self-end')}
            style={{ width: `${100 * difference.share}%` }}
          />
        </>
      )}
    </span>
  )
}

function signed(minutes: number) {
  return minutes > 0 ? `+${minutes}` : `−${-minutes}`
}

function spoken(outcome: string, heading = '') {
  if (outcome.startsWith('約')) return `${heading}${outcome}`
  return /^\d|^三年/.test(outcome) ? `${outcome}${heading}` : outcome
}

const limitLine = '-my-1.5 flex flex-col justify-center self-stretch border-l-4 border-foreground py-1.5 pl-3'

const columns = 'grid grid-cols-[3.5rem_1fr_3.75rem] gap-x-2 px-1 sm:grid-cols-[4rem_1fr_4.25rem] sm:gap-x-3 sm:px-2'

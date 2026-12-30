import { Fragment } from 'react'
import { cn } from '@/lib/utils'

const fills = ['bg-foreground', 'bg-foreground/45', 'bg-field']

export type Portion = { name: string; count: number; today?: number; change?: number }

type StackedBarProps = { label: string; portions: Portion[]; max: number; value: number; grows?: boolean; isQuiet?: boolean }

export function StackedBar({ label, portions, max, value, grows = false, isQuiet = false }: StackedBarProps) {
  return (
    <div className="@container">
      <div role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={max} aria-valuenow={value} className="flex h-5 gap-0.5">
        {portions.map(({ name, count, today = 0 }, index) => (
          <Fragment key={name}>
            {count > today && <span className={fills[index]} style={{ flexGrow: count - today, flexBasis: 0 }} />}
            {today > 0 && <span className={cn('min-w-1.5 bg-today', grows && 'today-grows')} style={{ flexGrow: today, flexBasis: 0 }} />}
          </Fragment>
        ))}
      </div>
      <dl className={cn('mt-2', isQuiet ? 'flex flex-wrap gap-x-3 gap-y-1' : 'grid auto-cols-[minmax(max-content,1fr)] grid-flow-col gap-x-1.5')}>
        {portions.map(({ name, count, change = 0 }, index) => (
          <div key={name} className={isQuiet ? 'flex items-center gap-1.5' : undefined}>
            <dt className={cn('flex items-center gap-1.5 whitespace-nowrap text-muted-foreground', !isQuiet && '@max-[18rem]:text-sm @max-[15rem]:flex-col @max-[15rem]:items-start @max-[15rem]:gap-1')}>
              <span aria-hidden className={cn('size-3', fills[index], index === 2 && 'border border-muted-foreground')} />
              {name}
            </dt>
            <dd>
              <span className={cn('block tabular-nums', !isQuiet && 'text-2xl leading-tight font-bold @max-[15rem]:text-xl')}>{count.toLocaleString('en-US')}</span>
              {change !== 0 && (
                <span className={cn('mt-0.5 flex items-center gap-1.5 font-bold whitespace-nowrap tabular-nums @max-[18rem]:text-sm', grows && 'today-counted')}>
                  <span aria-hidden className="size-3 bg-today" />
                  今天 {change > 0 ? `+${change}` : `−${-change}`}
                </span>
              )}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  )
}

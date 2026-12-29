import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

const fills = ['bg-foreground', 'bg-foreground/45', 'bg-field']

export type Portion = { name: string; count: number; note?: ReactNode }

export function StackedBar({ label, portions, max, value }: { label: string; portions: Portion[]; max: number; value: number }) {
  return (
    <div className="@container">
      <div role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={max} aria-valuenow={value} className="flex h-5 gap-0.5">
        {portions.map(({ name, count }, index) => count > 0 && <span key={name} className={fills[index]} style={{ flexGrow: count, flexBasis: 0 }} />)}
      </div>
      <dl className="mt-2 grid auto-cols-[minmax(max-content,1fr)] grid-flow-col gap-x-1.5">
        {portions.map(({ name, count }, index) => (
          <div key={name}>
            <dt className="flex items-center gap-1.5 whitespace-nowrap text-muted-foreground @max-[18rem]:text-sm">
              <span aria-hidden className={cn('size-3', fills[index], index === 2 && 'border border-muted-foreground')} />
              {name}
            </dt>
            <dd className="text-2xl leading-tight font-bold tabular-nums">{count.toLocaleString('en-US')}</dd>
          </div>
        ))}
      </dl>
    </div>
  )
}

import type { CSSProperties } from 'react'
import { cn } from '@/lib/utils'
import type { Figure } from './figures'

const digitEms = 0.62
const columns = 3

type StatRowProps = { spoken: string; figures: Figure[]; isLarge?: boolean; className?: string }

function written({ count, of }: Figure) {
  return { value: count.toLocaleString('en-US'), whole: of === undefined ? '' : ` / ${of.toLocaleString('en-US')}` }
}

export function StatRow({ spoken, figures, isLarge = false, className }: StatRowProps) {
  const widest = Math.max(...figures.map((figure) => written(figure).value.length + written(figure).whole.length * 0.6))
  return (
    <div className={cn('@container', className)}>
      <p className="sr-only">{spoken}</p>
      <ul aria-hidden className="grid grid-cols-3 gap-x-3 gap-y-4" style={{ '--fitting': `calc((100cqi - 1.5rem) / ${columns} / ${(widest * digitEms).toFixed(2)})` } as CSSProperties}>
        {figures.map((figure) => {
          const { value, whole } = written(figure)
          return (
            <li key={figure.name} className="min-w-0">
              <span className={cn('block leading-none font-bold whitespace-nowrap tabular-nums', isLarge ? 'text-[min(2.25rem,var(--fitting))]' : 'text-[min(1.625rem,var(--fitting))]')}>
                {value}
                {whole && <span className="text-[0.6em] font-normal">{whole}</span>}
              </span>
              <span className={cn('block leading-snug text-balance', isLarge ? 'mt-2' : 'mt-1 text-muted-foreground')}>{figure.name}</span>
            </li>
          )
        })}
      </ul>
    </div>
  )
}

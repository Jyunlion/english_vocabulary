import type { Ref } from 'react'
import { cn } from '@/lib/utils'
import { DoneTitle } from './done-title'

type ScoreTitleProps = { ref?: Ref<HTMLHeadingElement>; right: number; total: number; unit: string; verb?: string; isLarge?: boolean }

export function ScoreTitle({ ref, right, total, unit, verb = '答對', isLarge = false }: ScoreTitleProps) {
  if (right === total) return <DoneTitle ref={ref}>{`${total} ${unit}都${verb}了`}</DoneTitle>
  return (
    <>
      <h1 ref={ref} tabIndex={-1} className="font-bold outline-none">
        <span className="sr-only">{`${total} ${unit}${verb} ${right} ${unit}`}</span>
        <span aria-hidden className={cn('flex flex-wrap items-baseline gap-x-2 tabular-nums', isLarge && 'gap-x-3')}>
          <span className={cn('text-xl', isLarge && 'basis-full')}>{verb}</span>
          <span className={isLarge ? 'text-[clamp(4.5rem,17dvh,9rem)] leading-none' : 'text-6xl leading-none'}>{right}</span>
          <span className="text-2xl font-normal">
            / {total} {unit}
          </span>
        </span>
      </h1>
      <progress aria-hidden className="book-progress mt-4" max={total} value={right} />
    </>
  )
}

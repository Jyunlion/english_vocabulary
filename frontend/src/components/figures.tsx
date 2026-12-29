import { cn } from '@/lib/utils'

export type Figure = { count: number; of?: number; name: string }

export function Figures({ spoken, figures, isSmall = false }: { spoken: string; figures: Figure[]; isSmall?: boolean }) {
  return (
    <>
      <p className="sr-only">{spoken}</p>
      <ul aria-hidden className="flex flex-wrap gap-x-7 gap-y-3">
        {figures.map(({ count, of, name }) => (
          <li key={name}>
            <span className={cn('block leading-none font-bold tabular-nums', isSmall ? 'text-2xl' : 'text-4xl')}>
              {count.toLocaleString('en-US')}
              {of !== undefined && <span className="text-lg font-normal"> / {of.toLocaleString('en-US')}</span>}
            </span>
            <span className="mt-1.5 block">{name}</span>
          </li>
        ))}
      </ul>
    </>
  )
}

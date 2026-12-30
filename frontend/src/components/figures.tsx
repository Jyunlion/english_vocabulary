import { cn } from '@/lib/utils'

export type Figure = { count: number; of?: number; name: string }

export function Figures({ spoken, figures, isSmall = false }: { spoken: string; figures: Figure[]; isSmall?: boolean }) {
  return (
    <div className="@container">
      <p className="sr-only">{spoken}</p>
      <ul aria-hidden className={cn('gap-x-7 gap-y-3', isSmall && figures.length > 2 ? 'grid grid-cols-3 gap-x-4 @max-[15rem]:grid-cols-[repeat(3,auto)] @max-[15rem]:gap-x-2.5 sm:flex sm:flex-wrap sm:gap-x-7' : 'flex flex-wrap')}>
        {figures.map(({ count, of, name }) => (
          <li key={name}>
            <span className={cn('block leading-none font-bold tabular-nums', isSmall ? 'text-2xl @max-[15rem]:text-xl' : 'text-4xl')}>
              {count.toLocaleString('en-US')}
              {of !== undefined && <span className="text-lg font-normal"> / {of.toLocaleString('en-US')}</span>}
            </span>
            <span className="mt-1.5 block">{name}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}

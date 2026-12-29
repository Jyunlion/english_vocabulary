import type { ReactNode } from 'react'

export function BarRow({ name, value, max, figure }: { name: ReactNode; value: number; max: number; figure: ReactNode }) {
  return (
    <span className="@container block w-full">
      <span className="grid grid-cols-[1fr_auto] items-center gap-x-3 gap-y-1 @[17rem]:grid-cols-[8.5em_1fr_auto]">
        <span>{name}</span>
        <progress aria-hidden className="book-progress order-last col-span-2 @[17rem]:order-none @[17rem]:col-span-1" max={Math.max(1, max)} value={value} />
        <span className="min-w-[3.5em] text-right tabular-nums">{figure}</span>
      </span>
    </span>
  )
}

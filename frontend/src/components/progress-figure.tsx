import { DoneMark } from './done-mark'

export function ProgressFigure({ spoken, done, total }: { spoken: string; done: number; total: number }) {
  return (
    <span className="flex shrink-0 items-center gap-2 text-muted-foreground tabular-nums">
      <span className="sr-only">{spoken}</span>
      <span aria-hidden>{done > 0 && done < total ? `${done} / ${total}` : total}</span>
      {done >= total ? (
        <DoneMark />
      ) : (
        <progress aria-hidden className="book-progress w-12! h-1.5!" max={total} value={done} />
      )}
    </span>
  )
}

import { Check } from 'lucide-react'

export function ProgressFigure({ spoken, done, total }: { spoken: string; done: number; total: number }) {
  return (
    <span className="flex shrink-0 items-center gap-2 text-muted-foreground tabular-nums">
      <span className="sr-only">{spoken}</span>
      <span aria-hidden>{done > 0 && done < total ? `${done} / ${total}` : total}</span>
      {done >= total ? (
        <span aria-hidden className="grid size-5 place-items-center rounded-full bg-foreground text-background">
          <Check className="size-3.5" strokeWidth={3} />
        </span>
      ) : (
        <progress aria-hidden className="book-progress w-12! h-1.5!" max={total} value={done} />
      )}
    </span>
  )
}

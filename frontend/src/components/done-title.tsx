import type { Ref } from 'react'
import { Check } from 'lucide-react'

export function DoneTitle({ ref, children }: { ref?: Ref<HTMLHeadingElement>; children: string }) {
  return (
    <h1 ref={ref} tabIndex={-1} className="flex items-start gap-3 text-3xl leading-snug font-bold outline-none">
      <span aria-hidden className="mt-1 grid size-9 shrink-0 place-items-center rounded-full bg-foreground text-background">
        <Check className="size-6" strokeWidth={3} />
      </span>
      <span className="min-w-0 text-balance">{children}</span>
    </h1>
  )
}

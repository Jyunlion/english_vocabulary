import type { Ref } from 'react'
import { Check, X } from 'lucide-react'
import { cn } from '@/lib/utils'

type VerdictProps = { ref?: Ref<HTMLParagraphElement>; isRight: boolean; className?: string; children: string }

export function Verdict({ ref, isRight, className, children }: VerdictProps) {
  const Icon = isRight ? Check : X
  return (
    <p ref={ref} role="status" data-verdict tabIndex={-1} className={cn('flex items-start gap-2.5 text-xl font-bold outline-none', className)}>
      <span aria-hidden className={cn('mt-0.5 grid size-6 shrink-0 place-items-center rounded-full text-background', isRight ? 'bg-foreground' : 'bg-destructive')}>
        <Icon className="size-4" strokeWidth={3} />
      </span>
      {children}
    </p>
  )
}

import { useEffect, useRef, type ReactNode } from 'react'
import { Check, Repeat, X } from 'lucide-react'
import { cn } from '@/lib/utils'

type VerdictProps = { isRight: boolean; isAskedAgain?: boolean; className?: string; children: string }

export function Verdict({ isRight, isAskedAgain = false, className, children }: VerdictProps) {
  const verdict = useRef<HTMLParagraphElement>(null)

  useEffect(() => {
    verdict.current?.focus({ preventScroll: true })
  }, [])

  return (
    <p ref={verdict} role="status" aria-live="off" data-verdict tabIndex={-1} className={cn('flex scroll-mt-4 items-start gap-2.5 text-xl font-bold outline-none', className)}>
      <VerdictMark isRight={isRight} />
      <span>
        {children}
        {isAskedAgain && <span className="sr-only">，等一下再問一次</span>}
      </span>
      {isAskedAgain && <Repeat aria-hidden className="mt-1 size-5 shrink-0" strokeWidth={2.5} />}
    </p>
  )
}

export function KeyPiece({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <div data-key-piece className={className}>
      {children}
    </div>
  )
}

export function VerdictMark({ isRight }: { isRight: boolean }) {
  const Icon = isRight ? Check : X
  return (
    <span aria-hidden className={cn('mt-0.5 grid size-6 shrink-0 place-items-center rounded-full text-background', isRight ? 'bg-foreground' : 'bg-destructive')}>
      <Icon className="size-4" strokeWidth={3} />
    </span>
  )
}

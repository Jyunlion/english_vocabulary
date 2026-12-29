import type { ReactNode } from 'react'
import type { LucideIcon } from 'lucide-react'
import { cn } from '@/lib/utils'

export function IconLine({ Icon, className, children }: { Icon: LucideIcon; className?: string; children: ReactNode }) {
  return (
    <p className={cn('flex items-start gap-2.5', className)}>
      <Icon aria-hidden className="mt-[0.2em] size-[1.2em] shrink-0" />
      <span className="min-w-0 flex-1">{children}</span>
    </p>
  )
}

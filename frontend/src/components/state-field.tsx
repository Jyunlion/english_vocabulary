import type { ReactNode } from 'react'
import type { LucideIcon } from 'lucide-react'
import { cn } from '@/lib/utils'

export const stateButton = 'h-14 w-full text-lg sm:w-56'

type Props = { Icon?: LucideIcon; role?: 'status' | 'alert'; className?: string; title: ReactNode; children?: ReactNode }

export function StateField({ Icon, role, className, title, children }: Props) {
  return (
    <div role={role} className={cn('bg-field px-5 py-8 sm:px-8', className)}>
      {Icon && <Icon aria-hidden className="mb-4 size-10" strokeWidth={1.75} />}
      <p className="text-2xl leading-snug font-bold text-balance">{title}</p>
      {children && <div className="mt-6">{children}</div>}
    </div>
  )
}

import type { ReactNode } from 'react'
import { ChevronRight, type LucideIcon } from 'lucide-react'
import { Link } from 'react-router'
import { cn } from '@/lib/utils'

type RowLinkProps = { to: string; state?: unknown; Icon?: LucideIcon; note?: ReactNode; figure?: ReactNode; className?: string; children: ReactNode }

export function RowLink({ to, state, Icon, note, figure, className, children }: RowLinkProps) {
  return (
    <Link to={to} state={state} className={cn('flex min-h-14 items-center gap-3 border-b py-2 outline-none hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring/50', className)}>
      {Icon && <Icon aria-hidden className="size-5 shrink-0" />}
      <span className="min-w-0 flex-1">
        <span className="block">{children}</span>
        {note && <span className="block text-muted-foreground">{note}</span>}
      </span>
      {figure && <span className="shrink-0 text-muted-foreground tabular-nums">{figure}</span>}
      <ChevronRight aria-hidden className="size-5 shrink-0" />
    </Link>
  )
}

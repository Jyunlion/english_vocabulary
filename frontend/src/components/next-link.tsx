import { ChevronRight } from 'lucide-react'
import { Link } from 'react-router'
import { cn } from '@/lib/utils'

type NextLinkProps = { to: string; state?: unknown; action: string; lead: string; isOnField?: boolean; className?: string }

export function NextLink({ to, state, action, lead, isOnField = false, className }: NextLinkProps) {
  return (
    <Link to={to} state={state} className={cn('flex min-h-16 items-center gap-3 px-4 py-3 outline-none hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring/50', isOnField ? 'bg-background' : 'bg-field', className)}>
      <span className="min-w-0 flex-1">
        <span className="block text-xl font-bold">{action}</span>
        <span className="block text-base">{lead}</span>
      </span>
      <ChevronRight aria-hidden className="size-5 shrink-0" />
    </Link>
  )
}

import type { ReactNode } from 'react'
import { ChevronDown } from 'lucide-react'
import { cn } from '@/lib/utils'

export function FoldSummary({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <summary className={cn('flex min-h-11 w-fit cursor-pointer list-none items-center gap-1 font-medium text-muted-foreground outline-none hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50', className)}>
      {children}
      <ChevronDown aria-hidden className="size-5 shrink-0 [details[open]>summary>&]:rotate-180" />
    </summary>
  )
}

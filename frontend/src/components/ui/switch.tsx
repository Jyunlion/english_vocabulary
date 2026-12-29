import type { ComponentProps } from 'react'
import { cn } from '@/lib/utils'

export function Switch({ className, ...props }: Omit<ComponentProps<'input'>, 'type' | 'role'>) {
  return (
    <span className={cn('relative inline-flex h-7 w-12 shrink-0', className)}>
      <input type="checkbox" role="switch" className="peer absolute inset-0 size-full cursor-pointer opacity-0" {...props} />
      <span aria-hidden className="pointer-events-none h-full w-full rounded-full border-2 border-muted-foreground bg-background peer-checked:border-primary peer-checked:bg-primary peer-focus-visible:ring-[3px] peer-focus-visible:ring-ring/50" />
      <span aria-hidden className="pointer-events-none absolute top-1.5 left-1.5 size-4 rounded-full bg-muted-foreground transition-transform peer-checked:translate-x-5 peer-checked:bg-primary-foreground" />
    </span>
  )
}

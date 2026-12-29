import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

export function FilledField({ className, children }: { className?: string; children: ReactNode }) {
  return <section className={cn('flex min-w-0 flex-1 flex-col bg-field px-5 py-[clamp(1rem,4dvh,2.5rem)] before:flex-2 after:flex-3 sm:px-8', className)}>{children}</section>
}

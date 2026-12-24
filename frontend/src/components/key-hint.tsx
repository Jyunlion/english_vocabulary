import { cn } from '@/lib/utils'

export function KeyHint({ children, className }: { children: string | number; className?: string }) {
  return (
    <kbd aria-hidden className={cn('hidden font-sans text-sm font-normal opacity-70 [@media(hover:hover)]:inline', className)}>
      {children}
    </kbd>
  )
}

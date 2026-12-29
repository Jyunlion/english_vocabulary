import { cn } from '@/lib/utils'

export function ReservedText({ className, children }: { className?: string; children: string }) {
  return <span aria-hidden data-text={children} className={cn('invisible before:content-[attr(data-text)]', className)} />
}

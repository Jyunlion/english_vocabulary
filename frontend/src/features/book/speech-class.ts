import { cn } from '@/lib/utils'
import type { Speaker } from './genre'

export function speechClass({ isOnRight }: Speaker) {
  return cn('max-w-[88%] rounded-2xl px-4 py-2.5', isOnRight ? 'self-end rounded-tr-none border border-foreground/40' : 'self-start rounded-tl-none border border-transparent bg-field [--blank:var(--background)]')
}

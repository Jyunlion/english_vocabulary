import type { ReactNode } from 'react'
import { offerLookupPlace } from '@/lib/lookup-place'
import { useIsWide } from '@/lib/use-is-wide'
import { cn } from '@/lib/utils'

type Props = { className?: string; isPinned?: boolean; children?: ReactNode }

export function SideColumn({ className, isPinned = false, children }: Props) {
  const isWide = useIsWide()
  return (
    <div className={cn('min-w-0', className)}>
      {isWide && <div ref={offerLookupPlace} className="peer sticky top-8 z-10 h-0 [&>:not(:last-child)]:hidden" />}
      <div className={cn('peer-[:not(:empty)]:invisible peer-[:not(:empty)]:opacity-0 [&_h1]:visible', isPinned && 'lg:sticky lg:top-8')}>{children}</div>
    </div>
  )
}

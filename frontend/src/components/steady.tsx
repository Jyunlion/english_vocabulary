import type { ReactNode } from 'react'
import { useSettled, type Loading } from '@/lib/use-settled'
import { cn } from '@/lib/utils'

type Props = { until: Loading[]; frame?: ReactNode; className?: string; children: ReactNode }

export function Steady({ until, frame, className, children }: Props) {
  const isSettled = useSettled(until)
  return (
    <div className={cn(isSettled || !frame ? 'contents' : 'relative', className)} style={{ visibility: isSettled ? undefined : 'hidden' }}>
      {!isSettled && frame && <div aria-hidden className="visible absolute inset-x-0 top-0">{frame}</div>}
      {children}
    </div>
  )
}

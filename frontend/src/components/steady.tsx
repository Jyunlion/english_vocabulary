import type { ReactNode } from 'react'
import { useSettled, type Loading } from '@/lib/use-settled'
import { cn } from '@/lib/utils'

type Props = { until: Loading[]; className?: string; children: ReactNode }

export function Steady({ until, className, children }: Props) {
  const isSettled = useSettled(until)
  return <div className={cn('contents', className)} style={{ visibility: isSettled ? undefined : 'hidden' }}>{children}</div>
}

import { useEffect, useState } from 'react'
import { LoaderCircle, type LucideIcon } from 'lucide-react'
import { cn } from '@/lib/utils'

const unnoticedMs = 300

export function LoadingIcon({ icon: Icon, className }: { icon: LucideIcon; className: string }) {
  const [isNoticeable, setNoticeable] = useState(false)

  useEffect(() => {
    const timer = setTimeout(() => setNoticeable(true), unnoticedMs)
    return () => clearTimeout(timer)
  }, [])

  return isNoticeable ? <LoaderCircle data-testid="loading" className={cn('animate-spin', className)} /> : <Icon className={className} />
}

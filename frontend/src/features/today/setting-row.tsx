import type { ReactNode } from 'react'
import { ChevronDown } from 'lucide-react'
import { cn } from '@/lib/utils'

export const settingRow = 'flex min-h-14 flex-wrap items-center justify-between gap-x-4 gap-y-1 py-1.5'

type SettingFoldProps = { title: string; value: string; startsOpen?: boolean; className?: string; children: ReactNode }

export function SettingFold({ title, value, startsOpen = false, className, children }: SettingFoldProps) {
  return (
    <details className={cn('group/setting', className)} open={startsOpen}>
      <summary className={cn(settingRow, 'cursor-pointer list-none outline-none hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring/50')}>
        <span className="flex-1 group-open/setting:font-bold">{title}</span>
        <span className="flex items-center gap-2 font-bold tabular-nums">
          {value}
          <ChevronDown aria-hidden className="size-5 shrink-0 group-open/setting:rotate-180" />
        </span>
      </summary>
      <div className="pb-5">{children}</div>
    </details>
  )
}

import { useState } from 'react'
import { Label } from '@/components/ui/label'
import { isAutoPlayOn, setAutoPlay } from '@/lib/auto-play'
import { cn } from '@/lib/utils'

export function AutoPlayToggle({ className }: { className?: string }) {
  const [on, setOn] = useState(isAutoPlayOn)
  return (
    <Label className={cn('flex min-h-11 w-fit items-center gap-3 text-base font-normal', className)}>
      <input
        type="checkbox"
        className="size-5 shrink-0 accent-foreground"
        checked={on}
        onChange={(event) => {
          setAutoPlay(event.target.checked)
          setOn(event.target.checked)
        }}
      />
      新單字和看答案時，自動念發音
    </Label>
  )
}

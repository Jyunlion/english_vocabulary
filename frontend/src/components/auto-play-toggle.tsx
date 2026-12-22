import { useState } from 'react'
import { Label } from '@/components/ui/label'
import { isAutoPlayOn, setAutoPlay } from '@/lib/auto-play'

export function AutoPlayToggle() {
  const [on, setOn] = useState(isAutoPlayOn)
  return (
    <Label className="flex min-h-11 w-fit items-center gap-3 text-base font-normal">
      <input
        type="checkbox"
        className="size-5 accent-foreground"
        checked={on}
        onChange={(event) => {
          setAutoPlay(event.target.checked)
          setOn(event.target.checked)
        }}
      />
      看到答案時自動播放發音
    </Label>
  )
}

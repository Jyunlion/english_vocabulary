import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'

const usualTime = '08:00'

export function DailyReminder() {
  const [time, setTime] = useState(usualTime)
  const [added, setAdded] = useState(false)
  return (
    <div className="mb-4">
      <div className="flex flex-wrap items-center gap-3">
        <Label htmlFor="reminder-time" className="text-base font-normal">
          每天提醒我
        </Label>
        <input
          id="reminder-time"
          type="time"
          required
          className="h-11 border bg-background px-3 outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
          value={time}
          onChange={(event) => setTime(event.target.value || usualTime)}
        />
        <Button asChild variant="outline" className="h-11 text-base">
          <a href={`/api/reminder.ics?time=${time}`} onClick={() => setAdded(true)}>
            加進行事曆
          </a>
        </Button>
      </div>
      {added && (
        <p role="status" className="mt-3">
          手機會問要不要加進行事曆；如果只下載了檔案，打開它就能加入。要改時間或取消，在行事曆裡改。
        </p>
      )}
    </div>
  )
}

import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { isApplePhone } from '@/lib/home-screen'

const usualTime = '08:00'
const storageKey = 'reminder-time'

function rememberedTime() {
  try {
    return localStorage.getItem(storageKey)
  } catch {
    return null
  }
}

function rememberTime(time: string) {
  try {
    localStorage.setItem(storageKey, time)
  } catch {
    return
  }
}

export function DailyReminder() {
  const [previous] = useState(rememberedTime)
  const [time, setTime] = useState(previous ?? usualTime)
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
          <a href={`/api/reminder.ics?time=${time}`} 
            onClick={() => {
              rememberTime(time)
              setAdded(true)
            }}
          >
            加進行事曆
          </a>
        </Button>
      </div>
      {!added && previous && <p className="mt-3">這台裝置加過每天 {previous} 的提醒，要改時間或取消，在行事曆裡改。</p>}
      {added && (
        <p role="status" className="mt-3">
          {isApplePhone() ? '畫面跳出行事曆後，按「加入」就好。' : '手機會下載一個檔案。從畫面最上面往下滑，點剛下載的 vocabulary-reminder，用行事曆打開，再按儲存。'}加好之後，每天 {time} 手機會自己提醒。要改時間或取消，在行事曆裡改。
        </p>
      )}
    </div>
  )
}

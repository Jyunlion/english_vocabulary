import { useState } from 'react'
import { Bell, CalendarCheck } from 'lucide-react'
import { IconLine } from '@/components/icon-line'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { isApplePhone } from '@/lib/home-screen'

export const preferencesId = 'preferences'
const timeInputId = 'reminder-time'
const halfHour = 30
const timeKey = 'reminder-time'
const daysKey = 'reminder-days'
const week = [
  { name: '一', code: 'MO' },
  { name: '二', code: 'TU' },
  { name: '三', code: 'WE' },
  { name: '四', code: 'TH' },
  { name: '五', code: 'FR' },
  { name: '六', code: 'SA' },
  { name: '日', code: 'SU' },
]
const everyDay = week.map(({ code }) => code)

type Reminder = { time: string; days: string[] }

function thisHalfHour() {
  const now = new Date()
  const minutes = now.getMinutes() < halfHour ? '00' : `${halfHour}`
  return `${String(now.getHours()).padStart(2, '0')}:${minutes}`
}

function rememberedReminder(): Reminder | null {
  try {
    const time = localStorage.getItem(timeKey)
    return time ? { time, days: localStorage.getItem(daysKey)?.split(',') ?? everyDay } : null
  } catch {
    return null
  }
}

function rememberReminder({ time, days }: Reminder) {
  try {
    localStorage.setItem(timeKey, time)
    localStorage.setItem(daysKey, days.join(','))
  } catch {
    return
  }
}

function describe({ time, days }: Reminder) {
  if (days.length === week.length) return `每天 ${time}`
  return `每週${week.flatMap(({ name, code }) => (days.includes(code) ? [name] : [])).join('、')} ${time}`
}

export function ReminderLink() {
  const [isSet] = useState(() => rememberedReminder() !== null)
  if (isSet) return null
  return (
    <Button variant="ghost" className="h-11 text-base text-muted-foreground" onClick={showReminder}>
      <Bell aria-hidden className="size-5" />
      每天提醒我
    </Button>
  )
}

function showReminder() {
  const preferences = document.getElementById(preferencesId)
  if (preferences instanceof HTMLDetailsElement) preferences.open = true
  const time = document.getElementById(timeInputId)
  time?.scrollIntoView({ block: 'center' })
  time?.focus({ preventScroll: true })
}

export function DailyReminder() {
  const [previous] = useState(rememberedReminder)
  const [suggested] = useState(() => previous?.time ?? thisHalfHour())
  const [time, setTime] = useState(suggested)
  const [days, setDays] = useState(previous?.days ?? everyDay)
  const [added, setAdded] = useState<Reminder | null>(null)
  const isEveryDay = days.length === week.length

  function toggle(code: string) {
    const next = everyDay.filter((day) => (day === code) !== days.includes(day))
    if (next.length > 0) setDays(next)
  }

  return (
    <div className="mb-4">
      <div className="flex flex-wrap items-center gap-3">
        <Label htmlFor={timeInputId} className="text-base font-normal">
          提醒我
        </Label>
        <input
          id={timeInputId}
          type="time"
          required
          className="h-11 border bg-background px-3 outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
          value={time}
          onChange={(event) => setTime(event.target.value || suggested)}
        />
      </div>
      <fieldset className="mt-3 flex flex-wrap gap-1">
        <legend className="mb-1">星期幾提醒</legend>
        {week.map(({ name, code }) => (
          <label key={code} className="relative flex size-11 items-center justify-center border has-checked:bg-primary has-checked:font-bold has-checked:text-primary-foreground has-focus-visible:ring-[3px] has-focus-visible:ring-ring/50">
            <input type="checkbox" aria-label={`星期${name}`} className="absolute inset-0 opacity-0" checked={days.includes(code)} onChange={() => toggle(code)} />
            {name}
          </label>
        ))}
      </fieldset>
      <Button asChild variant="outline" className="mt-3 h-11 text-base">
        <a
          href={`/api/reminder.ics?time=${time}${isEveryDay ? '' : `&days=${days.join(',')}`}`}
          onClick={() => {
            rememberReminder({ time, days })
            setAdded({ time, days })
          }}
        >
          加進行事曆
        </a>
      </Button>
      {!added && previous && (
        <IconLine Icon={CalendarCheck} className="mt-3">
          {describe(previous)}，要改或取消到行事曆
        </IconLine>
      )}
      {added && (
        <div role="status" className="mt-4">
          <p className="font-bold">還差一步，{describe(added)} 就會提醒</p>
          <ol className="mt-1 list-decimal space-y-1 pl-6">
            {(isApplePhone() ? ['跳出行事曆後，按「加入」'] : ['從畫面最上面往下滑，點 vocabulary-reminder', '用行事曆打開，按儲存']).map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
        </div>
      )}
    </div>
  )
}

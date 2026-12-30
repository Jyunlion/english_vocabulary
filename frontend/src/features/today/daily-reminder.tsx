import { useState } from 'react'
import { CalendarCheck } from 'lucide-react'
import { cellFrame, cellInput, choiceCell } from '@/components/choice-cells'
import { IconLine } from '@/components/icon-line'
import { PickedField } from '@/components/picked-field'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { isApplePhone } from '@/lib/home-screen'
import { cn } from '@/lib/utils'
import { SettingFold } from './setting-row'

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

export function DailyReminder() {
  const [previous] = useState(rememberedReminder)
  const [suggested] = useState(() => previous?.time ?? thisHalfHour())
  const [time, setTime] = useState(suggested)
  const [days, setDays] = useState(previous?.days ?? everyDay)
  const [added, setAdded] = useState<Reminder | null>(null)
  const shown = added ?? previous
  const isEveryDay = days.length === week.length

  function toggle(code: string) {
    const next = everyDay.filter((day) => (day === code) !== days.includes(day))
    if (next.length > 0) setDays(next)
  }

  return (
    <SettingFold title="每天提醒" value={shown ? describe(shown) : '還沒設'}>
      <div className="flex flex-wrap items-center gap-3">
        <Label htmlFor={timeInputId} className="text-base font-normal">
          提醒我
        </Label>
        <PickedField id={timeInputId} type="time" required value={time} shown={time} onChange={(chosen) => setTime(chosen || suggested)} />
      </div>
      <fieldset className="@container mt-3">
        <legend className="mb-1">星期幾提醒</legend>
        <div className={cn(cellFrame, 'grid grid-cols-4 @min-[19.5rem]:grid-cols-7')}>
        {week.map(({ name, code }) => (
          <label key={code} className={cn(choiceCell, code === 'SU' && 'col-span-2 @min-[19.5rem]:col-span-1')}>
            <input type="checkbox" aria-label={`星期${name}`} className={cellInput} checked={days.includes(code)} onChange={() => toggle(code)} />
            {name}
          </label>
        ))}
        </div>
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
          要改或取消到行事曆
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
    </SettingFold>
  )
}

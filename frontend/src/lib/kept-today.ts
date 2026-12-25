import { forgetCopies } from '@/lib/copies'

const dayStartHour = 4
const zoneKey = 'time-zone'

type Kept<T> = { day: string; value: T }

export function keep(key: string, value: unknown, day = studyDay()) {
  try {
    localStorage.setItem(key, JSON.stringify({ day, value }))
  } catch {
    localStorage.removeItem(key)
  }
}

export function kept<T>(key: string): T | null {
  try {
    const stored = JSON.parse(localStorage.getItem(key) ?? 'null') as Kept<T> | null
    return stored?.day === studyDay() ? stored.value : null
  } catch {
    return null
  }
}

export function forget(key: string) {
  localStorage.removeItem(key)
}

export function forgetKept() {
  localStorage.removeItem('article-draft')
  localStorage.removeItem('missed-uses')
  localStorage.removeItem('use-results')
  forgetRounds()
}

export function forgetRounds() {
  for (const key of ['summary', 'study-round', 'tomorrow-round', 'undo-steps', 'open-card', 'listening', 'exam']) localStorage.removeItem(key)
  void forgetCopies()
}

export function studyDay(now = new Date()) {
  const wall = wallClock(now, localStorage.getItem(zoneKey) ?? undefined)
  wall.setUTCHours(wall.getUTCHours() - dayStartHour)
  return wall.toISOString().slice(0, 10)
}

export function rememberTimeZone(zone: string) {
  try {
    wallClock(new Date(), zone)
    localStorage.setItem(zoneKey, zone)
  } catch {
    localStorage.removeItem(zoneKey)
  }
}

function wallClock(at: Date, timeZone?: string) {
  const format = new Intl.DateTimeFormat('en-US', { timeZone, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric' })
  const parts = Object.fromEntries(format.formatToParts(at).map(({ type, value }) => [type, Number(value)]))
  return new Date(Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour))
}

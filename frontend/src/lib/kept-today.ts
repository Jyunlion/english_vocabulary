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

export function keptBefore<T>(key: string): T | null {
  try {
    const stored = JSON.parse(localStorage.getItem(key) ?? 'null') as Kept<T> | null
    return stored && stored.day !== studyDay() ? stored.value : null
  } catch {
    return null
  }
}

export function changeKept<T>(key: string, change: (value: T) => T | null) {
  try {
    const stored = JSON.parse(localStorage.getItem(key) ?? 'null') as Kept<T> | null
    if (!stored) return
    const value = change(stored.value)
    if (value) keep(key, value, stored.day)
    else forget(key)
  } catch {
    forget(key)
  }
}

export function forget(key: string) {
  localStorage.removeItem(key)
}

export function forgetKept() {
  localStorage.removeItem('article-draft')
  localStorage.removeItem('missed-uses')
  localStorage.removeItem('use-results')
  localStorage.removeItem('use-sentences')
  localStorage.removeItem('passage-gaps')
  forgetRounds()
}

export function forgetRounds() {
  for (const key of ['summary', 'study-round', 'tomorrow-round', 'undo-steps', 'open-card', 'listening', 'heard-reading', 'exam', 'practice-tiles', 'asked-tomorrow']) localStorage.removeItem(key)
  void forgetCopies()
}

export function studyDay(now = new Date()) {
  const wall = wallClock(now, localStorage.getItem(zoneKey) ?? undefined)
  wall.setUTCHours(wall.getUTCHours() - dayStartHour)
  return wall.toISOString().slice(0, 10)
}

export function calendarDay(at: Date) {
  return wallClock(at, localStorage.getItem(zoneKey) ?? undefined).toISOString().slice(0, 10)
}

export function clockTime(at: Date) {
  return at.toLocaleTimeString('en-GB', { timeZone: localStorage.getItem(zoneKey) ?? undefined, hour: '2-digit', minute: '2-digit' })
}

const earlyHours = 2

export function describeDayStart(wasHereYesterday: boolean, now = new Date()) {
  const hour = wallClock(now, localStorage.getItem(zoneKey) ?? undefined).getUTCHours()
  if (hour < dayStartHour) return '凌晨 4 點以後才算新的一天。'
  return wasHereYesterday && hour < dayStartHour + earlyHours ? '過了凌晨 4 點，已經算新的一天。' : null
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

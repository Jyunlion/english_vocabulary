import { forgetCopies } from '@/lib/copies'

const dayStartHour = 4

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
  const day = new Date(now)
  day.setHours(day.getHours() - dayStartHour)
  return [day.getFullYear(), day.getMonth() + 1, day.getDate()].map((part) => String(part).padStart(2, '0')).join('-')
}

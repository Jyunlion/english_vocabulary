type Kept<T> = { day: string; value: T }

export function keep(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify({ day: today(), value }))
  } catch {
    localStorage.removeItem(key)
  }
}

export function kept<T>(key: string): T | null {
  try {
    const stored = JSON.parse(localStorage.getItem(key) ?? 'null') as Kept<T> | null
    return stored?.day === today() ? stored.value : null
  } catch {
    return null
  }
}

export function forgetKept() {
  for (const key of ['study-round', 'practice']) localStorage.removeItem(key)
}

function today() {
  const now = new Date()
  return [now.getFullYear(), now.getMonth() + 1, now.getDate()].join('-')
}

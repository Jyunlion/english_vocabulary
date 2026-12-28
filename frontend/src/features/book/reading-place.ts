const startedKey = 'reading-started'
const storageKey = (readingId: number) => `reading-${readingId}`

export function savedPlace(readingId: number) {
  return Number(localStorage.getItem(storageKey(readingId)) ?? 0)
}

export function savePlace(readingId: number, paragraph: number) {
  try {
    localStorage.setItem(storageKey(readingId), String(paragraph))
  } catch {
    localStorage.removeItem(storageKey(readingId))
  }
}

export function startedReading() {
  return Number(localStorage.getItem(startedKey) ?? 0) || null
}

export function rememberStarted(readingId: number) {
  try {
    localStorage.setItem(startedKey, String(readingId))
  } catch {
    localStorage.removeItem(startedKey)
  }
}

export function forgetStarted(readingId: number) {
  if (startedReading() === readingId) localStorage.removeItem(startedKey)
}

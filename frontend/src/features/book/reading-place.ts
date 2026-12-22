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

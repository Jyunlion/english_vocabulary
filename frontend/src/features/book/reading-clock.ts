const longestPauseMs = 90_000
const slowestPlausible = 15
const fastestPlausible = 400
const storageKey = (readingId: number) => `reading-time-${readingId}`

export type ReadingClock = { stop: () => void; finish: () => number }

export function startReadingClock(readingId: number): ReadingClock {
  let spentMs = Number(localStorage.getItem(storageKey(readingId)) ?? 0)
  let since = Date.now()
  let isRunning = true

  function count() {
    const now = Date.now()
    if (!document.hidden) spentMs += Math.min(now - since, longestPauseMs)
    since = now
  }

  function keepTime() {
    try {
      localStorage.setItem(storageKey(readingId), String(spentMs))
    } catch {
      localStorage.removeItem(storageKey(readingId))
    }
  }

  function onVisibility() {
    if (document.hidden) {
      spentMs += Math.min(Date.now() - since, longestPauseMs)
      keepTime()
    }
    since = Date.now()
  }

  const activities = ['scroll', 'pointerdown', 'keydown'] as const
  activities.forEach((activity) => window.addEventListener(activity, count, { passive: true }))
  document.addEventListener('visibilitychange', onVisibility)

  function end() {
    count()
    isRunning = false
    activities.forEach((activity) => window.removeEventListener(activity, count))
    document.removeEventListener('visibilitychange', onVisibility)
  }

  return {
    stop() {
      if (!isRunning) return
      end()
      keepTime()
    },
    finish() {
      end()
      localStorage.removeItem(storageKey(readingId))
      return Math.round(spentMs / 1000)
    },
  }
}

export function wordsPerMinute(wordCount: number, seconds: number) {
  return Math.round((wordCount * 60) / seconds)
}

export function isPlausible(wordCount: number, seconds: number) {
  const speed = seconds > 0 ? wordsPerMinute(wordCount, seconds) : Infinity
  return speed >= slowestPlausible && speed <= fastestPlausible
}

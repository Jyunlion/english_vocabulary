const storageKey = 'seconds-per-step'
const usualSeconds = 10
const longestSeconds = 60
const weightOfNewest = 0.05

export function secondsPerStep() {
  try {
    const stored = Number(localStorage.getItem(storageKey))
    return stored > 0 ? stored : usualSeconds
  } catch {
    return usualSeconds
  }
}

export function recordStep(seconds: number) {
  if (seconds > longestSeconds) return
  try {
    localStorage.setItem(storageKey, String(secondsPerStep() * (1 - weightOfNewest) + seconds * weightOfNewest))
  } catch {
    return
  }
}

export function minutesFor(steps: number) {
  return Math.max(1, Math.round((steps * secondsPerStep()) / 60))
}

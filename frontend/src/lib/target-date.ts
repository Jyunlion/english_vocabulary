const storageKey = 'target-date'

export function keptTargetDate() {
  return localStorage.getItem(storageKey) ?? ''
}

export function keepTargetDate(day: string) {
  if (day) localStorage.setItem(storageKey, day)
  else localStorage.removeItem(storageKey)
}

export function isPreparingExam(today: string) {
  return keptTargetDate() > today
}

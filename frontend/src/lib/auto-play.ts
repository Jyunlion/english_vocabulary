const storageKey = 'auto-play-pronunciation'

export function isAutoPlayOn() {
  try {
    return localStorage.getItem(storageKey) === 'on'
  } catch {
    return false
  }
}

export function hasChosenAutoPlay() {
  try {
    return localStorage.getItem(storageKey) !== null
  } catch {
    return true
  }
}

export function setAutoPlay(on: boolean) {
  try {
    localStorage.setItem(storageKey, on ? 'on' : 'off')
  } catch {
    return
  }
}

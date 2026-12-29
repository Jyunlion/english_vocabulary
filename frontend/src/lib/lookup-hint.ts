const key = 'has-looked-up'

export function hasLookedUp() {
  return localStorage.getItem(key) !== null
}

export function rememberLookup() {
  try {
    localStorage.setItem(key, 'yes')
  } catch {
    return
  }
}

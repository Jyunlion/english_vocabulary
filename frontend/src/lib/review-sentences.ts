const storageKey = 'review-with-sentences'

export function reviewsWithSentences() {
  try {
    return localStorage.getItem(storageKey) === 'on'
  } catch {
    return false
  }
}

export function setReviewsWithSentences(on: boolean) {
  try {
    localStorage.setItem(storageKey, on ? 'on' : 'off')
  } catch {
    return
  }
}

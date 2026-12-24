export type TextSize = 'normal' | 'large' | 'largest'

const storageKey = 'text-size'
const scales: Record<TextSize, string> = { normal: '', large: '112.5%', largest: '125%' }

function isTextSize(value: string | null): value is TextSize {
  return value !== null && Object.hasOwn(scales, value)
}

export function textSize(): TextSize {
  try {
    const saved = localStorage.getItem(storageKey)
    return isTextSize(saved) ? saved : 'normal'
  } catch {
    return 'normal'
  }
}

export function applyTextSize(size = textSize()) {
  document.documentElement.style.fontSize = scales[size]
}

export function setTextSize(size: TextSize) {
  applyTextSize(size)
  try {
    localStorage.setItem(storageKey, size)
  } catch {
    return
  }
}

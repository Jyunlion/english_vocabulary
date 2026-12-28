import { useEffect, useRef, type MouseEvent } from 'react'

const doubleTapMs = 400

let tappedAt = -Infinity
document.addEventListener('click', () => (tappedAt = performance.now()), { capture: true })

export function useDoubleTap(shown: unknown) {
  const guardedUntil = useRef(-Infinity)
  useEffect(() => {
    const shownAt = performance.now()
    const followsTap = shownAt - tappedAt < doubleTapMs
    guardedUntil.current = followsTap ? shownAt + doubleTapMs : -Infinity
  }, [shown])

  return (event: MouseEvent) => {
    const usedPointer = event.detail > 0
    return usedPointer && performance.now() < guardedUntil.current
  }
}

export function useDoubleTapGuard(shown: unknown) {
  const isDoubleTap = useDoubleTap(shown)
  return function unlessDoubleTap(action: () => void) {
    return (event: MouseEvent) => {
      if (!isDoubleTap(event)) action()
    }
  }
}

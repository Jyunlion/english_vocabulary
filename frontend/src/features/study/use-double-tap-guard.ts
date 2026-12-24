import { useEffect, useRef, type MouseEvent } from 'react'

const doubleTapMs = 400

export function useDoubleTapGuard(shown: unknown) {
  const shownAt = useRef(0)
  useEffect(() => {
    shownAt.current = performance.now()
  }, [shown])

  return function unlessDoubleTap(action: () => void) {
    return (event: MouseEvent) => {
      const usedPointer = event.detail > 0
      if (usedPointer && performance.now() - shownAt.current < doubleTapMs) return
      action()
    }
  }
}

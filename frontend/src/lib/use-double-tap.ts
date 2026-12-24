import { useEffect, useRef, type MouseEvent } from 'react'

const doubleTapMs = 400

export function useDoubleTap(shown: unknown) {
  const shownAt = useRef(0)
  useEffect(() => {
    shownAt.current = performance.now()
  }, [shown])

  return (event: MouseEvent) => {
    const usedPointer = event.detail > 0
    return usedPointer && performance.now() - shownAt.current < doubleTapMs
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

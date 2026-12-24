import { useEffect, useRef } from 'react'

export function useStopwatch(isRunning: boolean) {
  const seconds = useRef(0)

  useEffect(() => {
    if (!isRunning) return
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') seconds.current += 1
    }, 1000)
    return () => window.clearInterval(timer)
  }, [isRunning])

  return function takeSeconds() {
    const taken = seconds.current
    seconds.current = 0
    return taken
  }
}

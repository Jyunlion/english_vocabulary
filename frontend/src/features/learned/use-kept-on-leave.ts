import { useEffect, useMemo, useRef } from 'react'

export function useKeptOnLeave() {
  const waiting = useRef<(() => void) | null>(null)
  const change = useMemo(() => {
    function drop() {
      const dropped = waiting.current
      waiting.current = null
      return dropped
    }
    return {
      hold: (keep: () => void) => {
        waiting.current = keep
      },
      keepNow: () => drop()?.(),
      drop,
    }
  }, [])

  useEffect(() => {
    const { keepNow } = change
    const keepWhenHidden = () => {
      if (document.visibilityState === 'hidden') keepNow()
    }
    window.addEventListener('pagehide', keepNow)
    document.addEventListener('visibilitychange', keepWhenHidden)
    return () => {
      window.removeEventListener('pagehide', keepNow)
      document.removeEventListener('visibilitychange', keepWhenHidden)
      keepNow()
    }
  }, [change])

  return change
}

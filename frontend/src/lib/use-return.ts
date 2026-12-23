import { useEffect, useEffectEvent } from 'react'

const longAwayMs = 10 * 60 * 1000

export function useReturnAfterLongAway(onReturn: () => void) {
  const returned = useEffectEvent(onReturn)
  useEffect(() => {
    let leftAt: number | null = null
    function changed() {
      if (document.visibilityState === 'hidden') {
        leftAt = Date.now()
        return
      }
      if (leftAt !== null && Date.now() - leftAt >= longAwayMs) returned()
      leftAt = null
    }
    document.addEventListener('visibilitychange', changed)
    return () => document.removeEventListener('visibilitychange', changed)
  }, [])
}

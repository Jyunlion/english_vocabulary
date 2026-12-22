import { useEffect, useEffectEvent } from 'react'
import { api } from '@/lib/api'

const checkEveryMs = 5000

export function useReconnect(isWaiting: boolean, onReconnect: () => void) {
  const reconnected = useEffectEvent(onReconnect)
  useEffect(() => {
    if (!isWaiting) return
    async function check() {
      if (document.visibilityState === 'hidden') return
      try {
        await api('/health')
        reconnected()
      } catch {
        return
      }
    }
    const timer = window.setInterval(() => void check(), checkEveryMs)
    window.addEventListener('online', check)
    return () => {
      window.clearInterval(timer)
      window.removeEventListener('online', check)
    }
  }, [isWaiting])
}

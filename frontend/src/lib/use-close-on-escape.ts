import { useEffect, useEffectEvent } from 'react'

export function useCloseOnEscape(onClose: () => void) {
  const close = useEffectEvent(onClose)
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key !== 'Escape') return
      event.preventDefault()
      close()
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [])
}

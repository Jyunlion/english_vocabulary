import { useEffect, useEffectEvent } from 'react'

const opened: (() => void)[] = []

export function useCloseOnEscape(onClose: () => void) {
  const close = useEffectEvent(onClose)
  useEffect(() => {
    const closeThis = () => close()
    function onKeyDown(event: KeyboardEvent) {
      if (event.key !== 'Escape' || event.defaultPrevented || opened.at(-1) !== closeThis) return
      event.preventDefault()
      closeThis()
    }
    opened.push(closeThis)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      opened.splice(opened.indexOf(closeThis), 1)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [])
}

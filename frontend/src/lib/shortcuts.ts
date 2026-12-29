import { useEffect } from 'react'
import { useNavigate } from 'react-router'

const usesKeysItself = 'button, a, summary, select, textarea, input:not([type=radio])'

function isInside(target: EventTarget | null, selector: string) {
  return target instanceof HTMLElement && target.closest(selector) !== null
}

export function isProceedKey({ key, target }: KeyboardEvent) {
  return (key === ' ' || key === 'Enter') && !isInside(target, usesKeysItself)
}

export function useRoundShortcuts(leaveTo: string, onUndo: (() => void) | null) {
  const navigate = useNavigate()
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.repeat || event.defaultPrevented || event.altKey || event.shiftKey || isInside(event.target, 'textarea, input:not([type=radio]), select')) return
      if (event.key === 'Escape') void navigate(leaveTo)
      if (event.key.toLowerCase() === 'z' && onUndo) {
        event.preventDefault()
        onUndo()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  })
}

export function useEnterToStart(start: () => unknown) {
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key !== 'Enter' || event.repeat || event.defaultPrevented || !isProceedKey(event)) return
      event.preventDefault()
      start()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  })
}

export function useEnterToOpen(path: string) {
  const navigate = useNavigate()
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Enter' && !event.repeat && event.target === document.body) void navigate(path)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [navigate, path])
}

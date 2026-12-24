import { useEffect, useEffectEvent } from 'react'

const opened: (() => void)[] = []
let leaving: number | undefined

function isPanelEntry() {
  return (window.history.state as { isPanel?: boolean } | null)?.isPanel === true
}

function onPopState() {
  if (!isPanelEntry()) opened.at(-1)?.()
  else if (opened.length === 0) window.history.back()
}

function add(close: () => void) {
  if (opened.length === 0) window.addEventListener('popstate', onPopState)
  window.clearTimeout(leaving)
  opened.push(close)
  if (!isPanelEntry()) window.history.pushState({ ...window.history.state, isPanel: true }, '')
}

function remove(close: () => void) {
  opened.splice(opened.indexOf(close), 1)
  if (opened.length > 0) return
  leaving = window.setTimeout(() => {
    if (isPanelEntry()) window.history.back()
  })
}

export function useCloseOnBack(onClose: () => void) {
  const close = useEffectEvent(onClose)
  useEffect(() => {
    const closeThis = () => close()
    add(closeThis)
    return () => remove(closeThis)
  }, [])
}

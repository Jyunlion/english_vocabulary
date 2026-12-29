import { useSyncExternalStore } from 'react'

const wideScreen = '(width >= 64rem)'

function subscribe(onChange: () => void) {
  const screen = window.matchMedia?.(wideScreen)
  screen?.addEventListener('change', onChange)
  return () => screen?.removeEventListener('change', onChange)
}

export function useIsWide() {
  return useSyncExternalStore(subscribe, () => window.matchMedia?.(wideScreen).matches ?? false)
}

import { useSyncExternalStore } from 'react'
import type { Summary } from '@/lib/summary'

type InstallPrompt = Event & { prompt: () => Promise<unknown> }

const storageKey = 'home-screen-hint'
const listeners = new Set<() => void>()
let offered: InstallPrompt | null = null

function changed() {
  for (const listener of listeners) listener()
}

export function listenForInstallPrompt() {
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault()
    offered = event as InstallPrompt
    changed()
  })
  window.addEventListener('appinstalled', () => {
    offered = null
    dismissHomeScreenHint()
  })
}

export function dismissHomeScreenHint() {
  try {
    localStorage.setItem(storageKey, 'off')
  } catch {
    return
  } finally {
    changed()
  }
}

function isDismissed() {
  try {
    return localStorage.getItem(storageKey) === 'off'
  } catch {
    return true
  }
}

function canBeAdded() {
  const isTouch = window.matchMedia('(pointer: coarse)').matches
  const isInstalled = window.matchMedia('(display-mode: standalone)').matches || ('standalone' in navigator && navigator.standalone === true)
  return isTouch && !isInstalled
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function useHomeScreenHint() {
  const isWanted = useSyncExternalStore(subscribe, () => canBeAdded() && !isDismissed())
  const isTurnedDown = useSyncExternalStore(subscribe, () => canBeAdded() && isDismissed())
  const prompt = useSyncExternalStore(subscribe, () => offered)
  return { isWanted, isTurnedDown, prompt }
}

const newcomerDays = 7

export function useIsHomeScreenHinted({ learnedCount, activeDayCount }: Pick<Summary, 'learnedCount' | 'activeDayCount'>) {
  return useHomeScreenHint().isWanted && learnedCount > 0 && activeDayCount <= newcomerDays
}

export function isApplePhone(userAgent = navigator.userAgent) {
  return /iPhone|iPad|iPod/.test(userAgent)
}

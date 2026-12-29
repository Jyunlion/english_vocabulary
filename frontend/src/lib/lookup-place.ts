import { useSyncExternalStore } from 'react'

let place: HTMLElement | null = null
const listeners = new Set<() => void>()

function setPlace(next: HTMLElement | null) {
  place = next
  listeners.forEach((listener) => listener())
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function offerLookupPlace(element: HTMLElement | null) {
  setPlace(element)
  return () => {
    if (place === element) setPlace(null)
  }
}

export function useLookupPlace() {
  return useSyncExternalStore(subscribe, () => place)
}

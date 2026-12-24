import { useEffect, type MouseEvent } from 'react'
import { useLocation, useNavigate } from 'react-router'

type Entry = { idx?: number; isPanel?: boolean } | null

const visited = new Map<number, string>()

function currentEntry() {
  return window.history.state as Entry
}

function cameFrom(place: number, pages: string[]) {
  const last = visited.get(place - 1)
  return last !== undefined && pages.some((page) => page.split('?')[0] === last)
}

export function useVisitedPages() {
  const { pathname, key } = useLocation()
  useEffect(() => {
    const place = currentEntry()?.idx
    if (place !== undefined) visited.set(place, pathname)
  }, [pathname, key])
}

export function useWayBack(...pages: string[]) {
  const navigate = useNavigate()
  return (event: MouseEvent) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey) return
    const entry = currentEntry()
    if (entry?.idx === undefined || !cameFrom(entry.idx, pages)) return
    event.preventDefault()
    void navigate(entry.isPanel ? -2 : -1)
  }
}

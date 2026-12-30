import { useEffect } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useLocation } from 'react-router'
import { saveLater, waitingMethod } from '@/lib/outbox'
import type { ReadingTitle } from './api'

const storageKey = 'deleted-article'
const articlePath = (id: number) => `/readings/${id}`

export function deletedArticle() {
  return Number(sessionStorage.getItem(storageKey) ?? 0) || null
}

export function markDeleted(id: number) {
  sessionStorage.setItem(storageKey, String(id))
}

export function keepAfterAll() {
  sessionStorage.removeItem(storageKey)
}

export function isDeletionWaiting(id: number) {
  return waitingMethod(articlePath(id)) === 'DELETE'
}

export function useDeletionOnLeaving() {
  const queryClient = useQueryClient()
  const { pathname } = useLocation()
  useEffect(() => {
    const id = deletedArticle()
    if (id === null || pathname === articlePath(id) || pathname.startsWith(`${articlePath(id)}/`)) return
    keepAfterAll()
    saveLater(articlePath(id), 'DELETE', undefined, () => {
      for (const key of ['readings', 'sections']) void queryClient.invalidateQueries({ queryKey: [key] })
    })
    queryClient.removeQueries({ queryKey: ['readings', String(id)] })
    queryClient.setQueryData<ReadingTitle[]>(['readings'], (readings) => readings?.filter((reading) => reading.id !== id))
  }, [pathname, queryClient])
}

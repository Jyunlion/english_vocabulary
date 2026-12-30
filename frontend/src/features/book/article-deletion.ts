import { useEffect, useMemo, useSyncExternalStore } from 'react'
import { useQueryClient, type QueryClient } from '@tanstack/react-query'
import { useLocation } from 'react-router'
import { api, ApiError } from '@/lib/api'
import { studyDay } from '@/lib/kept-today'
import { saveLater, waitingMethod } from '@/lib/outbox'
import { textHash } from '@/lib/text-hash'
import type { Reading, ReadingTitle } from './api'

type Deletion = { id: number; day: string; shape: string }

const storageKey = 'deleted-articles'
const articlePath = (id: number) => `/readings/${id}`
const subscribers = new Set<() => void>()
let unstored: string | null = null

function stored() {
  return unstored ?? localStorage.getItem(storageKey) ?? '[]'
}

function parsed(text: string): Deletion[] {
  try {
    return JSON.parse(text) as Deletion[]
  } catch {
    return []
  }
}

function write(deletions: Deletion[]) {
  const text = JSON.stringify(deletions)
  try {
    localStorage.setItem(storageKey, text)
    unstored = null
  } catch {
    unstored = text
  }
  subscribers.forEach((notify) => notify())
}

function subscribe(notify: () => void) {
  subscribers.add(notify)
  window.addEventListener('storage', notify)
  return () => {
    subscribers.delete(notify)
    window.removeEventListener('storage', notify)
  }
}

type Text = Pick<Reading, 'title' | 'paragraphs'>

function textsOf({ title, paragraphs }: Text) {
  return [title, ...paragraphs.map(({ text }) => text)]
}

function shapeOf(article: Text) {
  return `text ${textHash(JSON.stringify(textsOf(article)))}`
}

function lengthsOf(article: Text) {
  return textsOf(article).map(({ length }) => length).join(' ')
}

function isUnchangedSince(shape: string, article: Text) {
  return shape === (shape.startsWith('text ') ? shapeOf(article) : lengthsOf(article))
}

export function markDeleted(article: Pick<Reading, 'id' | 'title' | 'paragraphs'>) {
  write([...parsed(stored()).filter(({ id }) => id !== article.id), { id: article.id, day: studyDay(), shape: shapeOf(article) }])
}

export function keepAfterAll(id: number) {
  const deletions = parsed(stored())
  if (deletions.some((deletion) => deletion.id === id)) write(deletions.filter((deletion) => deletion.id !== id))
}

export function useDeletedArticles() {
  const text = useSyncExternalStore(subscribe, stored)
  return useMemo(() => new Set(parsed(text).map(({ id }) => id)), [text])
}

export function isDeletionWaiting(id: number) {
  return waitingMethod(articlePath(id)) === 'DELETE'
}

async function deleteUnlessChanged({ id, shape }: Deletion, queryClient: QueryClient) {
  let isUnchanged: boolean
  try {
    isUnchanged = isUnchangedSince(shape, await api<Reading>(articlePath(id)))
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) keepAfterAll(id)
    return
  }
  if (!parsed(stored()).some((deletion) => deletion.id === id)) return
  if (isUnchanged) {
    saveLater(articlePath(id), 'DELETE', undefined, () => {
      for (const key of ['readings', 'sections']) void queryClient.invalidateQueries({ queryKey: [key] })
    })
    queryClient.removeQueries({ queryKey: ['readings', String(id)] })
    queryClient.setQueryData<ReadingTitle[]>(['readings'], (readings) => readings?.filter((reading) => reading.id !== id))
  }
  keepAfterAll(id)
}

export function useDeletionOnLaterDay(isSignedIn: boolean) {
  const queryClient = useQueryClient()
  const { pathname } = useLocation()
  useEffect(() => {
    if (!isSignedIn) return
    function deleteFromEarlierDays() {
      if (document.visibilityState === 'hidden') return
      const isOpen = (id: number) => `${pathname}/`.startsWith(`${articlePath(id)}/`)
      for (const deletion of parsed(stored())) {
        if (deletion.day < studyDay() && !isOpen(deletion.id)) void deleteUnlessChanged(deletion, queryClient)
      }
    }
    deleteFromEarlierDays()
    window.addEventListener('online', deleteFromEarlierDays)
    document.addEventListener('visibilitychange', deleteFromEarlierDays)
    return () => {
      window.removeEventListener('online', deleteFromEarlierDays)
      document.removeEventListener('visibilitychange', deleteFromEarlierDays)
    }
  }, [pathname, isSignedIn, queryClient])
}

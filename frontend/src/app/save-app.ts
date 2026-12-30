import { useEffect } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { loadLaterPages } from './load-later-pages'

const quietMs = 300
const largeDownloads: unknown[] = ['offline-copy', 'device-backup']

export function useAppSavedWhenIdle() {
  const queryClient = useQueryClient()
  useEffect(() => {
    let timer: number | undefined
    const wait = () => {
      window.clearTimeout(timer)
      timer = window.setTimeout(() => {
        if (queryClient.isFetching({ predicate: ({ queryKey }) => !largeDownloads.includes(queryKey[0]) }) > 0) return
        stop()
        void loadLaterPages().then(saveApp)
      }, quietMs)
    }
    const unfollow = queryClient.getQueryCache().subscribe(wait)
    const stop = () => {
      window.clearTimeout(timer)
      unfollow()
    }
    wait()
    return stop
  }, [queryClient])
}

async function saveApp() {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return
  try {
    const { active } = await navigator.serviceWorker.register('/service-worker.js')
    active?.postMessage('save-app')
  } catch {
    return
  }
}

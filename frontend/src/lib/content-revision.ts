import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { api } from '@/lib/api'

export type LastImport = { glossCount: number; importedAt: string | null }

export const contentRevisedAt = '2026-12-25T03:10:00Z'
const storageKey = 'content-revision-seen'

function rememberSeen() {
  try {
    localStorage.setItem(storageKey, contentRevisedAt)
  } catch {
    return
  }
}

export function useLastImport(isWanted = true) {
  return useQuery({ queryKey: ['imports'], queryFn: () => api<LastImport>('/imports'), enabled: isWanted })
}

export function useOutdatedContent() {
  const [isDismissed, setIsDismissed] = useState(() => localStorage.getItem(storageKey) === contentRevisedAt)
  const lastImport = useLastImport(!isDismissed)

  function dismiss() {
    rememberSeen()
    setIsDismissed(true)
  }

  return { lastImport, isOutdated: !isDismissed && lastImport.data !== undefined && isBeforeRevision(lastImport.data), dismiss }
}

function isBeforeRevision({ importedAt }: LastImport) {
  return importedAt === null || new Date(importedAt) < new Date(contentRevisedAt)
}

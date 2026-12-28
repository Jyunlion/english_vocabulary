import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { api } from '@/lib/api'

export type LastImport = { glossCount: number; importedAt: string | null; unfinished?: boolean }

const contentRevisedAt = '2026-12-26T04:01:00Z'
export const contentNews = ['連載小說《第九個房間》，共 77 集，一路陪到書的最後一個單字', '單字卡多一句說明，講拆開的部分怎麼變成這個意思', '多 25 篇簡單短文，學到哪裡都有得讀', '更多閱讀測驗、段落填空、介系詞、搭配和意思相近的題目', '點短文裡的字，看到的意思更完整', '改正書裡 45 句例句的翻譯，或加上說明']
const storageKey = 'content-revision-seen'

function rememberSeen() {
  try {
    localStorage.setItem(storageKey, contentRevisedAt)
  } catch {
    return
  }
}

export function useLastImport() {
  return useQuery({ queryKey: ['imports'], queryFn: () => api<LastImport>('/imports') })
}

export function useOutdatedContent() {
  const [isDismissed, setIsDismissed] = useState(() => localStorage.getItem(storageKey) === contentRevisedAt)
  const lastImport = useLastImport()

  function dismiss() {
    rememberSeen()
    setIsDismissed(true)
  }

  const isUnfinished = lastImport.data?.unfinished === true
  return { lastImport, isUnfinished, isOutdated: !isDismissed && lastImport.data !== undefined && isBeforeRevision(lastImport.data), dismiss }
}

function isBeforeRevision({ importedAt }: LastImport) {
  return importedAt === null || new Date(importedAt) < new Date(contentRevisedAt)
}

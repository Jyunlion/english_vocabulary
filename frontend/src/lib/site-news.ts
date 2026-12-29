import { useState } from 'react'
import type { Summary } from './summary'

const updatedOn = '2026-12-30'
export const siteNews = [
  { text: '小考和各種練習', to: '/learned' },
  { text: '每個月來了幾天、記得幾成', to: '/calendar' },
  { text: '留下來的句子、放到最後的單字', to: '/book' },
]
const storageKey = 'site-news-seen'

export function useSiteNews({ startedOn, learnedCount }: Pick<Summary, 'startedOn' | 'learnedCount'>) {
  const [isSeen, setIsSeen] = useState(() => localStorage.getItem(storageKey) === updatedOn)

  function dismiss() {
    try {
      localStorage.setItem(storageKey, updatedOn)
    } finally {
      setIsSeen(true)
    }
  }

  return { isNew: !isSeen && learnedCount > 0 && startedOn < updatedOn, dismiss }
}

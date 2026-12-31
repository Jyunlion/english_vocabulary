import { useState } from 'react'
import type { Summary } from './summary'

const updatedOn = '2027-01-01'
export const siteNews = [
  { text: '複習也會用聽的問', to: '/study' },
  { text: '練習改成看圖就能選', to: '/learned' },
  { text: '月曆看得出哪天學得多', to: '/calendar' },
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

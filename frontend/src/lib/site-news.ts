import { useState } from 'react'
import type { Summary } from './summary'

const updatedOn = '2027-01-02'
export const siteNews = [
  { text: '答過的單字，隔天不再重問', to: '/study' },
  { text: '同一個字的忘記次數，合起來算', to: '/learned' },
  { text: '沒網路時，也看得到最近的進度', to: '/book' },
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

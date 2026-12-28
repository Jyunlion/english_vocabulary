import { useState } from 'react'
import type { Summary } from './summary'

const updatedOn = '2026-12-29'
export const siteNews = [
  '現在用不到的單字，可以按「放到最後再學」',
  '單字下面的「用的時候」會說語氣重不重、會不會冒犯人',
  '例句和短文裡想用的句子，按書籤就能留下來',
  '記牢的單字，可以練看中文想英文',
  '搜尋找得到書的頁碼、MP3 編號，和短文裡的中文句子',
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

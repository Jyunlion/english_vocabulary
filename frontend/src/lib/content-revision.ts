import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { api } from '@/lib/api'
import { copyKeeper } from '@/lib/copies'
import { copyFirst } from '@/lib/copy-first'

export type LastImport = { glossCount: number; importedAt: string | null; unfinished?: boolean }

const contentRevisedAt = '2026-12-28T16:47:00Z'
export const contentNews = ['18 篇工作上自己要寫的東西，例如請假、催款、進度報告、簡報稿和致詞，都有三題和段落填空', '160 個單字多了一句提醒，講語氣和場合，例如 postpone 和 defer 差在哪裡、哪些字會冒犯人', '書上 15 句現在比較少這樣說的例句，加上一般的說法', '書上在例句裡畫底線的詞組，2,157 句照樣標出來', '再 292 個常用的單字有搭配題可以練，例如 ancient、survive、annual', '再 196 個常用的單字有詞性題，例如 succeed、apply、prescribe', '再 17 篇信件、公告和評論，像多益的閱讀題，前面的章節和 350 頁以後都有', '再 12 篇對話，例如藥局、訂房間、停車罰單，聽的時候每個人的聲音不一樣', '再 167 篇短文有段落填空，題型像多益第六大題，打開短文後按「先不看，做段落填空」', '33 個單字的拆解改寫成真正的意思，例如 instinct 的 in 是「在內」，不是「沒有」', '再 244 個單字有一句說明，講拆開的部分怎麼變成這個意思，前面幾章補得最多', '433 篇短文和小說重新校對過，改掉前後對不上的地方和有兩個答案的題目', '短文和小說的中文翻譯重新潤過，近 700 處改得更通順', '點字查意思時，短文和例句裡有 3,326 處寫明這一句用的是哪個意思，例如 pull down 是「拆掉」', '對話改成口語的說法，例如 I’ll、it’s', '單字的每一種題目和例句都重新做過一遍，換掉近 100 處不夠清楚的句子和選項', '近 600 題選搭配換了更難分辨的選項，答錯時的說明也重寫了', '選介系詞的 432 題都寫了為什麼是這個字', '連載小說前面排得比較密，剛開始學的兩週，一兩天就有下一集', '再 357 個字查得到意思，例如 currently、quarterly']
const storageKey = 'content-revision-seen'

function rememberSeen() {
  try {
    localStorage.setItem(storageKey, contentRevisedAt)
  } catch {
    return
  }
}

const path = '/imports'

export const lastImportFirst = copyFirst(['imports'], path, (lastImport: LastImport) => lastImport)

async function fetchLastImport() {
  const keepCopy = copyKeeper()
  const lastImport = await api<LastImport>(path)
  void keepCopy(path, lastImport).catch(() => undefined)
  return lastImport
}

export function useLastImport() {
  return useQuery({ queryKey: ['imports'], queryFn: fetchLastImport })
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

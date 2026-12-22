import { useEffect, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { QueryState } from '@/components/query-state'
import { api } from '@/lib/api'
import { useClipPlayer } from '@/lib/use-clip-player'
import type { SearchResults as Results } from './api'
import { WordItem } from './word-item'

const typingPauseMs = 250
const maxResults = 30

export function SearchResults({ text }: { text: string }) {
  const settled = useSettled(text)
  const player = useClipPlayer()
  const results = useQuery({
    queryKey: ['sections', 'search', settled],
    queryFn: () => api<Results>(`/words?q=${encodeURIComponent(settled)}`),
  })
  return (
    <QueryState query={results}>
      {({ words, similar }) => (
        <>
          <p role="status">
            {words.length === 0 && `這本書裡找不到「${settled}」。可以檢查拼法，或改用中文意思找。`}
            {similar && `找不到「${settled}」，拼法接近的有：`}
            {!similar && words.length > 0 && words.length < maxResults && `找到 ${words.length} 個單字。`}
            {words.length >= maxResults && `先列出 ${maxResults} 個，多打幾個字可以縮小範圍。`}
          </p>
          {words.length > 0 && (
            <ul className="mt-4 border-t">
              {words.map((word) => (
                <li key={word.id} className="border-b">
                  <WordItem word={word} affix={word.affix} player={player} />
                </li>
              ))}
            </ul>
          )}
          {player.failed && (
            <p role="alert" className="sticky bottom-0 bg-background py-4 text-destructive">
              這段發音播不出來，請再按一次。
            </p>
          )}
        </>
      )}
    </QueryState>
  )
}

function useSettled(text: string) {
  const [settled, setSettled] = useState(text)
  useEffect(() => {
    const timer = setTimeout(() => setSettled(text), typingPauseMs)
    return () => clearTimeout(timer)
  }, [text])
  return settled
}

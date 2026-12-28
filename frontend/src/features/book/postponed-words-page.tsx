import { BackLink } from '@/components/back-link'
import { QueryState } from '@/components/query-state'
import { useClipPlayer } from '@/lib/use-clip-player'
import { usePostponedWords } from './api'
import { WordItem } from './word-item'

export function PostponedWordsPage() {
  const words = usePostponedWords()
  const player = useClipPlayer()
  return (
    <>
      <BackLink to="/book" label="全書" />
      <h1 className="text-3xl font-bold">放到最後的單字</h1>
      <QueryState query={words}>
        {(data) => (
          <>
            <p className="mt-3 mb-6">{data.length === 0 ? '現在沒有放到最後的單字。' : '其他單字都學完才會出現。想早點學，打開單字，按「今天就學」或「照原來的順序學」。'}</p>
            {data.length > 0 && (
              <ul className="border-t">
                {data.map((word) => (
                  <li key={word.id} className="border-b">
                    <WordItem word={word} affix={word.affix} note={`第 ${word.page} 頁`} player={player} />
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
      </QueryState>
    </>
  )
}

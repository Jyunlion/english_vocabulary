import { BackLink } from '@/components/back-link'
import { EmptyState } from '@/components/empty-state'
import { QueryState } from '@/components/query-state'
import { useClipPlayer } from '@/lib/use-clip-player'
import { usePostponedWords } from './api'
import { ListTitle } from './list-title'
import { WordItem } from './word-item'

export function PostponedWordsPage() {
  const words = usePostponedWords()
  const player = useClipPlayer()
  return (
    <>
      <BackLink to="/book" label="全書" />
      <ListTitle count={words.data?.length} unit="個">放到最後的單字</ListTitle>
      <QueryState query={words}>
        {(data) => (
          <>
            {data.length === 0 && <EmptyState to="/book" action="回到全書">沒有放到最後的單字</EmptyState>}
            {data.length > 0 && (
              <ul className="border-t">
                {data.map((word) => (
                  <li key={word.id} className="border-b">
                    <WordItem word={word} affix={word.affix} part={word.part} note={`第 ${word.page} 頁`} player={player} />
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

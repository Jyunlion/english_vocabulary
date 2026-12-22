import { useQuery } from '@tanstack/react-query'
import { X } from 'lucide-react'
import { QueryState } from '@/components/query-state'
import { Button } from '@/components/ui/button'
import { useClipPlayer } from '@/lib/use-clip-player'
import { searchQuery } from './api'
import { WordItem } from './word-item'

const mostShown = 3

export function WordLookup({ text, onClose }: { text: string; onClose: () => void }) {
  const player = useClipPlayer()
  const results = useQuery(searchQuery(text))
  return (
    <section
      aria-label={`查「${text}」`}
      className="fixed inset-x-0 bottom-0 max-h-[55dvh] overflow-y-auto border-t-4 border-foreground bg-background pb-[env(safe-area-inset-bottom)]"
    >
      <div className="mx-auto max-w-2xl px-5">
        <div className="sticky top-0 flex items-center justify-between bg-background pt-2">
          <h2 lang="en" className="text-lg font-bold">
            {text}
          </h2>
          <Button variant="ghost" size="icon" className="-mr-3 size-11" aria-label="關閉" onClick={onClose}>
            <X className="size-5" />
          </Button>
        </div>
        <QueryState query={results}>
          {({ words, similar }) =>
            words.length === 0 || similar ? (
              <p className="pb-6">這個字在書裡沒有單獨的解釋。</p>
            ) : (
              <ul className="border-t">
                {words.slice(0, mostShown).map((word) => (
                  <li key={word.id} className="border-b last:border-b-0">
                    <WordItem word={word} affix={word.affix} via={word.via} player={player} />
                  </li>
                ))}
              </ul>
            )
          }
        </QueryState>
        {player.failed && (
          <p role="alert" className="pb-4 text-destructive">
            這段發音播不出來，請再按一次。
          </p>
        )}
      </div>
    </section>
  )
}

import { useQuery } from '@tanstack/react-query'
import { Headphones } from 'lucide-react'
import { Link } from 'react-router'
import { QueryState } from '@/components/query-state'
import { Button } from '@/components/ui/button'
import { canListen } from '@/features/learned/clips'
import { practiceLeft } from '@/features/learned/kept-practice'
import { useClipPlayer } from '@/lib/use-clip-player'
import { learnedWords, searchQuery } from './api'
import { describePlace, pageLink, pagePath, type Place } from './place'
import { WordItem } from './word-item'

export function PlaceResults({ text, place }: { text: string; place: Place }) {
  const results = useQuery(searchQuery(text))
  const player = useClipPlayer()
  return (
    <QueryState query={results}>
      {({ words }) => {
        const learned = learnedWords({ words })
        return (
          <>
            <p role="status">{words.length > 0 ? `${describePlace(place)}有 ${words.length} 個單字${learned.length > 0 && learned.length < words.length ? `，學過 ${learned.length} 個` : ''}。` : `${describePlace(place)}沒有單字。`}</p>
            {place.kind === 'page' && learned.length > 0 && (
              <div className="mt-4 flex flex-wrap gap-3">
                <Button asChild variant="outline" className="h-12 text-base">
                  <Link to={`${pagePath(place.number)}/practice`}>{practiceLeft(pagePath(place.number)) > 0 ? `接著練，還剩 ${practiceLeft(pagePath(place.number))} 個` : `練習這一頁學過的 ${learned.length} 個`}</Link>
                </Button>
                {canListen(learned) && (
                  <Button asChild variant="outline" className="h-12 text-base">
                    <Link to={`${pagePath(place.number)}/listen`}>
                      <Headphones aria-hidden className="size-5" />
                      連續播放
                    </Link>
                  </Button>
                )}
              </div>
            )}
            {words.length > 0 && (
              <ul className="mt-4 border-t">
                {words.map((word) => (
                  <li key={word.id} className="border-b">
                    <WordItem word={word} affix={word.affix} player={player} />
                  </li>
                ))}
              </ul>
            )}
            {place.kind === 'page' && (
              <nav aria-label="翻頁" className="mt-4 flex justify-between">
                {place.number > 1 && <PageLink page={place.number - 1} label="上一頁" />}
                <PageLink page={place.number + 1} label="下一頁" />
              </nav>
            )}
            {player.failure && (
              <p role="alert" className="sticky bottom-(--bottom-nav,0px) bg-background py-4 text-destructive">
                {player.failure}
              </p>
            )}
          </>
        )
      }}
    </QueryState>
  )
}

function PageLink({ page, label }: { page: number; label: string }) {
  return (
    <Link to={pageLink(page)} className="inline-flex min-h-11 items-center underline underline-offset-4 outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">
      {label}
    </Link>
  )
}

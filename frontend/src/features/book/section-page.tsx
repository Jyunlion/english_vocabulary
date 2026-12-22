import { useQuery } from '@tanstack/react-query'
import { ChevronDown, ChevronLeft } from 'lucide-react'
import { Link, useParams } from 'react-router'
import { QueryState } from '@/components/query-state'
import { PlayButton } from '@/components/word/play-button'
import { WordDetail } from '@/components/word/word-detail'
import { WordParts } from '@/components/word/word-parts'
import { api } from '@/lib/api'
import { affixColor } from '@/lib/book'
import { useClipPlayer } from '@/lib/use-clip-player'
import { cn } from '@/lib/utils'
import type { SectionDetail, WordStatus } from './api'

const statusLabel: Record<WordStatus, string> = { new: '還沒學', learning: '學習中', firm: '記牢了' }

export function SectionPage() {
  const { sectionId } = useParams()
  const player = useClipPlayer()
  const section = useQuery({
    queryKey: ['sections', sectionId],
    queryFn: () => api<SectionDetail>(`/sections/${sectionId}`),
  })
  return (
    <>
      <Link to="/book" className="mb-4 -ml-1 inline-flex h-11 items-center gap-1 hover:underline">
        <ChevronLeft className="size-5" />
        全書
      </Link>
      <QueryState query={section}>
        {(data) => (
          <>
            <h1 lang="en" className={cn('text-4xl font-bold', affixColor(data.part))}>
              {data.affix}
            </h1>
            <p lang="en" className="mt-2 text-lg">
              {data.meaning}
              {data.variants.length > 0 && <span className="ml-3 text-muted-foreground">{data.variants.join(', ')}</span>}
            </p>
            <ul className="mt-6 border-t">
              {data.words.map((word) => (
                <li key={word.id} className="border-b">
                  <details className="group">
                    <summary className="flex min-h-14 cursor-pointer list-none items-center gap-3 py-2 outline-none hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring/50">
                      <span lang="en" className="text-xl font-bold">
                        {word.headword}
                      </span>
                      <span className="min-w-0 flex-1 truncate text-muted-foreground group-open:invisible">
                        {word.senses.map((sense) => sense.meaning).join('；')}
                      </span>
                      <span className="shrink-0">{statusLabel[word.status]}</span>
                      <ChevronDown aria-hidden className="size-5 shrink-0 group-open:rotate-180" />
                    </summary>
                    <div className="space-y-6 pt-2 pb-8">
                      <div className="flex items-center gap-1">
                        <span className="text-lg">{word.pronunciations.map((ipa) => `[${ipa}]`).join(' ')}</span>
                        <PlayButton player={player} track={word.track} clip={word.audio} label={`播放 ${word.headword} 的發音`} />
                      </div>
                      <div className="bg-field px-5 py-5">
                        <WordParts parts={word.parts} />
                      </div>
                      <WordDetail word={word} player={player} />
                    </div>
                  </details>
                </li>
              ))}
            </ul>
            {player.failed && (
              <p role="alert" className="mt-4 text-destructive">
                這段發音播不出來，請再按一次。
              </p>
            )}
          </>
        )}
      </QueryState>
    </>
  )
}

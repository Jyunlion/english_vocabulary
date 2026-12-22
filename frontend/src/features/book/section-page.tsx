import { useQuery } from '@tanstack/react-query'
import { ChevronLeft } from 'lucide-react'
import { Link, useParams } from 'react-router'
import { QueryState } from '@/components/query-state'
import { api } from '@/lib/api'
import { affixColor } from '@/lib/book'
import { useClipPlayer } from '@/lib/use-clip-player'
import { cn } from '@/lib/utils'
import { AffixSample } from './affix-sample'
import { useAffixes, type SectionDetail } from './api'
import { groupLink } from './groups'
import { WordItem } from './word-item'

export function SectionPage() {
  const { sectionId } = useParams()
  const player = useClipPlayer()
  const section = useQuery({
    queryKey: ['sections', sectionId],
    queryFn: () => api<SectionDetail>(`/sections/${sectionId}`),
  })
  const { data: affixes } = useAffixes()
  const listed = affixes?.find(({ affix }) => affix === section.data?.affix)
  return (
    <>
      <Link to={section.data ? groupLink(section.data) : '/book'} className="mb-4 -ml-1 inline-flex h-11 items-center gap-1 hover:underline">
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
            {listed?.translation && <p className="mt-1 text-lg">{listed.translation}</p>}
            {listed && <AffixSample sample={listed.sample} />}
            <ul className="mt-6 border-t">
              {data.words.map((word) => (
                <li key={word.id} className="border-b">
                  <WordItem word={word} player={player} />
                </li>
              ))}
            </ul>
            {player.failed && (
              <p role="alert" className="sticky bottom-0 bg-background py-4 text-destructive">
                這段發音播不出來，請再按一次。
              </p>
            )}
          </>
        )}
      </QueryState>
    </>
  )
}

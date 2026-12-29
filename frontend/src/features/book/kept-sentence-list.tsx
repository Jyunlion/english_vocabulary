import { Ellipsis } from 'lucide-react'
import { Link } from 'react-router'
import { KeepSentenceButton } from '@/components/word/keep-sentence-button'
import { ReadAloudButton } from '@/components/word/read-aloud-button'
import { cn } from '@/lib/utils'
import { useReadings } from './api'
import type { KeptSentence } from './kept-sentences'

export function KeptSentenceList({ sentences, isSplit = false, namesSource = false }: { sentences: KeptSentence[]; isSplit?: boolean; namesSource?: boolean }) {
  const { data: readings = [] } = useReadings()
  return (
    <ul className={cn('border-t', isSplit && 'lg:grid lg:grid-cols-2 lg:gap-x-10 xl:gap-x-14')}>
      {sentences.map(({ id, text, translation, source }) => {
        const reading = readings.find(({ title }) => title === source)
        return (
          <li key={id} className="reveals flex items-start gap-1 border-b pt-3">
            <div className="min-w-0 flex-1">
              <p lang="en" className="text-lg leading-normal whitespace-pre-line wrap-anywhere">
                {text}
              </p>
              {translation && <p className="mt-0.5 text-muted-foreground whitespace-pre-line">{translation}</p>}
              <span className="relative block">
                {!namesSource && <Ellipsis aria-hidden className="reveal-cue pointer-events-none absolute top-3 left-0 size-5 text-muted-foreground" />}
                <Link
                  to={reading ? `/readings/${reading.id}` : `/book?q=${encodeURIComponent(source)}`}
                  className={cn(!namesSource && 'revealed', 'inline-flex min-h-11 flex-wrap content-center items-center gap-x-2 text-sm text-muted-foreground underline underline-offset-4 outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50')}
                >
                  <span lang="en">{source}</span>
                  {reading?.translation}
                </Link>
              </span>
            </div>
            <div className="-mt-2 -mr-2 flex max-w-24 flex-col items-end pb-2">
              <KeepSentenceButton sentence={{ text, translation, source }} />
              <ReadAloudButton text={text} isIconOnly />
            </div>
          </li>
        )
      })}
    </ul>
  )
}

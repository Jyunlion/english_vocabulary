import { Ellipsis } from 'lucide-react'
import { Link } from 'react-router'
import { KeepSentenceButton } from '@/components/word/keep-sentence-button'
import { ReadAloudButton } from '@/components/word/read-aloud-button'
import { useReadings } from './api'
import type { KeptSentence } from './kept-sentences'

export function KeptSentenceList({ sentences }: { sentences: KeptSentence[] }) {
  const { data: readings = [] } = useReadings()
  return (
    <ul className="border-t">
      {sentences.map(({ id, text, translation, source }) => {
        const reading = readings.find(({ title }) => title === source)
        return (
          <li key={id} className="reveals border-b py-4">
            <div className="flex items-start gap-1">
              <div className="min-w-0 flex-1">
                <p lang="en" className="text-lg leading-relaxed whitespace-pre-line wrap-anywhere">
                  {text}
                </p>
                {translation && <p className="mt-1 leading-relaxed whitespace-pre-line text-muted-foreground">{translation}</p>}
              </div>
              <KeepSentenceButton sentence={{ text, translation, source }} className="-mt-1.5 -mr-2" />
            </div>
            <div className="flex flex-wrap items-center gap-x-5">
              <ReadAloudButton text={text} />
              <span className="relative">
                <Ellipsis aria-hidden className="reveal-cue pointer-events-none absolute top-3 left-0 size-5 text-muted-foreground" />
                <Link
                  to={reading ? `/readings/${reading.id}` : `/book?q=${encodeURIComponent(source)}`}
                  lang="en"
                  className="revealed inline-flex min-h-11 items-center text-muted-foreground underline underline-offset-4 outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
                >
                  {source}
                </Link>
              </span>
            </div>
          </li>
        )
      })}
    </ul>
  )
}

import type { ReactNode } from 'react'
import { Link, useLocation } from 'react-router'
import { Highlighted } from '@/components/word/highlighted'
import { KeepSentenceButton } from '@/components/word/keep-sentence-button'
import { fromStudy } from '@/features/book/api'
import { keepCardOpen } from '@/features/study/kept-session'
import type { Marked } from '@/lib/book'
import { useGlosses } from '@/lib/glosses'
import type { Passage } from '@/lib/sense-here'
import { cn } from '@/lib/utils'

export type Sentence = { key: string; shown: Marked; passage: Passage; translation?: string; listen?: ReactNode; keptFrom?: string; source?: { readingId: number; label: string; title: string; focus: string } }

type Props = { sentence: Sentence; cardId?: number; isDense: boolean; stressesPhrase?: boolean; onLookup?: (plainWord: string, passage: Passage) => void }

export function SentenceLine({ sentence: { shown, passage, translation, listen, keptFrom, source }, cardId, isDense, stressesPhrase, onLookup }: Props) {
  const glosses = useGlosses()
  const isStudying = useLocation().pathname === '/study'
  return (
    <li className="reveals flex items-start gap-1">
      <div className="min-w-0 flex-1">
        <p lang="en" className={cn('leading-relaxed whitespace-pre-line', !isDense && 'text-lg')}>
          <Highlighted example={shown} stressesPhrase={stressesPhrase} glosses={glosses} onLookup={onLookup && ((plainWord) => onLookup(plainWord, passage))} />
        </p>
        {translation && <p className="mt-0.5 leading-relaxed whitespace-pre-line text-muted-foreground">{translation}</p>}
        {source && (
          <Link
            to={`/readings/${source.readingId}`}
            state={{ ...(isStudying && fromStudy), focus: source.focus }}
            onClick={() => isStudying && cardId !== undefined && keepCardOpen(cardId)}
            className="inline-block min-h-11 py-2.5 text-muted-foreground underline underline-offset-4 outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
          >
            {source.label}
            <span lang="en">{source.title}</span>
          </Link>
        )}
      </div>
      <div className="-my-1.5 flex shrink-0 flex-col sm:flex-row-reverse">
        {listen}
        {keptFrom && translation && <KeepSentenceButton isSecondary sentence={{ text: shown.text, translation, source: keptFrom }} />}
      </div>
    </li>
  )
}

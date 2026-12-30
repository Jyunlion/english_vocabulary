import { Bookmark } from 'lucide-react'
import { RowLink } from '@/components/row-link'
import { translatedSentences } from '@/lib/matched-sentences'
import { cn } from '@/lib/utils'
import type { Paragraph } from './api'
import { useKeptSentences, useKeptToggle, type Sentence } from './kept-sentences'

function bringIntoView(element: HTMLElement | null) {
  element?.scrollIntoView({ block: 'nearest' })
}

export function ParagraphSentences({ paragraphs, source }: { paragraphs: Paragraph[]; source: string }) {
  const { data: kept = [] } = useKeptSentences()
  const sentences = paragraphs.flatMap(translatedSentences)
  const hasKept = sentences.some(({ text }) => kept.some((sentence) => text.includes(sentence.text)))
  return (
    <div ref={bringIntoView} className="mt-2 mb-4 ml-4 scroll-my-4">
      <h3 className="py-2 font-bold">要留哪一句？</h3>
      <ul className="border-t">
        {sentences.map(({ text, translation }) => (
          <li key={text} className="border-b last:border-b-0">
            <SentenceToKeep sentence={{ text, translation, source }} />
          </li>
        ))}
      </ul>
      {hasKept && (
        <RowLink to="/sentences" Icon={Bookmark} figure={`${kept.length} 句`} className="border-t">
          留下來的句子
        </RowLink>
      )}
    </div>
  )
}

function SentenceToKeep({ sentence }: { sentence: Sentence }) {
  const { isKept, toggle } = useKeptToggle(sentence)
  return (
    <button
      type="button"
      aria-pressed={isKept}
      disabled={!toggle}
      className={cn('flex min-h-12 w-full items-start gap-3 px-3 py-3 text-left outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50', isKept ? 'bg-field' : 'enabled:hover:bg-muted')}
      onClick={toggle ?? undefined}
    >
      <span className="sr-only">留下這一句：</span>
      <span lang="en" className="min-w-0 flex-1 text-lg leading-relaxed wrap-anywhere">
        {sentence.text}
      </span>
      {toggle && <Bookmark aria-hidden className={cn('mt-1 size-5 shrink-0', isKept && 'fill-current')} />}
    </button>
  )
}

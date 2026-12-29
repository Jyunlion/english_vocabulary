import { Bookmark } from 'lucide-react'
import { RowLink } from '@/components/row-link'
import { KeepSentenceButton } from '@/components/word/keep-sentence-button'
import { translatedSentences } from '@/lib/matched-sentences'
import type { Paragraph } from './api'
import { useKeptSentences } from './kept-sentences'

function bringIntoView(element: HTMLElement | null) {
  element?.scrollIntoView({ block: 'nearest' })
}

export function ParagraphSentences({ paragraph, source }: { paragraph: Paragraph; source: string }) {
  const { data: kept = [] } = useKeptSentences()
  const sentences = translatedSentences(paragraph)
  const hasKept = sentences.some(({ text }) => kept.some((sentence) => text.includes(sentence.text)))
  return (
    <div ref={bringIntoView} className="mt-2 mb-4 ml-4 scroll-my-4">
      <h3 className="py-2 font-bold">要留哪一句？</h3>
      <ul className="border-t">
        {sentences.map(({ text, translation }) => (
          <li key={text} className="flex items-start gap-1 border-b py-3 last:border-b-0">
            <p lang="en" className="min-w-0 flex-1 text-lg leading-relaxed wrap-anywhere">
              {text}
            </p>
            <KeepSentenceButton sentence={{ text, translation, source }} className="-mt-1.5 -mr-2" />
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

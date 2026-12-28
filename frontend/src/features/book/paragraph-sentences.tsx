import { KeepSentenceButton } from '@/components/word/keep-sentence-button'
import { translatedSentences } from '@/lib/matched-sentences'
import type { Paragraph } from './api'

export function ParagraphSentences({ paragraph, source }: { paragraph: Paragraph; source: string }) {
  return (
    <div className="mt-2 mb-4 ml-4">
      <p>按書籤留下想用的句子：</p>
      <ul className="mt-2 border-t">
        {translatedSentences(paragraph).map(({ text, translation }) => (
          <li key={text} className="flex items-start gap-1 border-b py-3 last:border-b-0">
            <p lang="en" className="min-w-0 flex-1 text-lg leading-relaxed wrap-anywhere">
              {text}
            </p>
            <KeepSentenceButton sentence={{ text, translation, source }} className="-mt-1.5 -mr-2" />
          </li>
        ))}
      </ul>
    </div>
  )
}

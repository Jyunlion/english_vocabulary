import { ReadAloudButton } from '@/components/word/read-aloud-button'
import { SentenceLine } from '@/components/word/sentence-line'
import { useSentencesUsing } from '@/features/book/using-sentences'
import { cn } from '@/lib/utils'

type Props = { word: string; seen?: string; cardId?: number; isDense?: boolean; className?: string }

export function SentencesUsing({ word, seen, cardId, isDense = false, className }: Props) {
  const found = useSentencesUsing(word, seen)
  if (found.length === 0) return null
  return (
    <ul aria-label="短文裡的句子" className={cn('space-y-2', className)}>
      {found.map(({ readingId, title, text, translation, focus, paragraph }) => (
        <SentenceLine
          key={readingId}
          cardId={cardId}
          isDense={isDense}
          sentence={{ key: String(readingId), shown: { text, focus }, passage: { text: paragraph }, translation, listen: <ReadAloudButton text={text} isIconOnly />, keptFrom: title, source: { readingId, label: '', title, focus: focus[0] } }}
        />
      ))}
    </ul>
  )
}

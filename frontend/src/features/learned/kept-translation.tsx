import { KeepSentenceButton } from '@/components/word/keep-sentence-button'
import type { Sentence } from '@/features/book/kept-sentences'
import { cn } from '@/lib/utils'

export function KeptTranslation({ sentence, className }: { sentence: Sentence; className?: string }) {
  return (
    <div className={cn('flex min-h-11 items-start gap-1', className)}>
      <p className="min-w-0 flex-1 leading-relaxed text-muted-foreground">{sentence.translation}</p>
      <KeepSentenceButton sentence={sentence} className="-mt-2 -mr-3" />
    </div>
  )
}

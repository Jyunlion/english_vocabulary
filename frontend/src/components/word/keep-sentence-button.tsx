import { Bookmark } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { longestKept, useKeepSentence, useKeptSentences, type Sentence } from '@/features/book/kept-sentences'
import { cn } from '@/lib/utils'

export function KeepSentenceButton({ sentence, isSecondary = false, className }: { sentence: Sentence; isSecondary?: boolean; className?: string }) {
  const { data: kept } = useKeptSentences()
  const { keep, drop } = useKeepSentence()
  if (!kept || sentence.text.length > longestKept || sentence.translation.length > longestKept) return null
  const mine = kept.find(({ text }) => text === sentence.text)
  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      className={cn('size-11 rounded-full hover:bg-foreground/10', isSecondary && !mine && 'revealed', className)}
      aria-label={mine ? '不留這一句了' : '留下這一句'}
      aria-pressed={mine !== undefined}
      onClick={() => (mine ? drop(mine.id) : keep(sentence))}
    >
      <Bookmark aria-hidden className={cn('size-5', mine && 'fill-current')} />
    </Button>
  )
}

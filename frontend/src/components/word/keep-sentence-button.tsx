import { Bookmark } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useKeptToggle, type Sentence } from '@/features/book/kept-sentences'
import { cn } from '@/lib/utils'

export function KeepSentenceButton({ sentence, isSecondary = false, className }: { sentence: Sentence; isSecondary?: boolean; className?: string }) {
  const { isKept, toggle } = useKeptToggle(sentence)
  if (!toggle) return null
  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      className={cn('size-11 rounded-full hover:bg-foreground/10', isSecondary && !isKept && 'revealed', className)}
      aria-label={isKept ? '不留這一句了' : '留下這一句'}
      aria-pressed={isKept}
      onClick={toggle}
    >
      <Bookmark aria-hidden className={cn('size-5', isKept && 'fill-current')} />
    </Button>
  )
}

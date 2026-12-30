import { cn } from '@/lib/utils'
import type { ReadingTitle } from './api'
import { lengthStep, roundedWords } from './reading-record'

const steps = [1, 2, 3]

export function LengthMark({ reading }: { reading: Pick<ReadingTitle, 'wordCount'> }) {
  const words = roundedWords(reading)
  if (words === 0) return null
  const filled = lengthStep(words)
  return (
    <span title={`約 ${words} 字`} data-length={filled} className="inline-flex w-4.5 shrink-0 flex-col gap-0.75">
      <span className="sr-only">約 {words} 字</span>
      {steps.map((step) => (
        <span key={step} aria-hidden className={cn('h-0.75', step <= filled ? 'bg-foreground' : 'bg-(--track)')} />
      ))}
    </span>
  )
}

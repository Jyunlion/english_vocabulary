import { useState } from 'react'
import { Label } from '@/components/ui/label'
import { reviewStyle, setReviewStyle, type ReviewStyle } from '@/lib/review-style'
import { cn } from '@/lib/utils'

const styles: { value: ReviewStyle; label: string }[] = [
  { value: 'word', label: '只看單字' },
  { value: 'sentence', label: '單字加一句英文' },
  { value: 'mixed', label: '單字、句子、發音換著問' },
]

export function ReviewStyleSelect({ className }: { className?: string }) {
  const [chosen, setChosen] = useState(reviewStyle)

  function choose(style: ReviewStyle) {
    setReviewStyle(style)
    setChosen(style)
  }

  return (
    <div className={cn('flex flex-wrap items-center gap-x-3 gap-y-1', className)}>
      <Label htmlFor="review-style" className="text-base font-normal">
        複習時
      </Label>
      <select
        id="review-style"
        className="h-11 max-w-full border bg-background px-3 outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
        value={chosen}
        onChange={(event) => choose(event.target.value as ReviewStyle)}
      >
        {styles.map(({ value, label }) => (
          <option key={value} value={value}>
            {label}
          </option>
        ))}
      </select>
    </div>
  )
}

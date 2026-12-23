import { useState } from 'react'
import { Label } from '@/components/ui/label'
import { reviewsWithSentences, setReviewsWithSentences } from '@/lib/review-sentences'

export function ReviewSentencesToggle() {
  const [on, setOn] = useState(reviewsWithSentences)
  return (
    <Label className="flex min-h-11 w-fit items-center gap-3 text-base font-normal">
      <input
        type="checkbox"
        className="size-5 shrink-0 accent-foreground"
        checked={on}
        onChange={(event) => {
          setReviewsWithSentences(event.target.checked)
          setOn(event.target.checked)
        }}
      />
      複習時單字下面附一句英文
    </Label>
  )
}

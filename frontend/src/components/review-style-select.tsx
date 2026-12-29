import { useState } from 'react'
import { ChoiceCells, type Choice } from '@/components/choice-cells'
import { reviewStyle, setReviewStyle, type ReviewStyle } from '@/lib/review-style'

const styles: Choice<ReviewStyle>[] = [
  { value: 'word', label: '只看單字', className: 'justify-start px-3 py-1.5 text-left text-balance' },
  { value: 'sentence', label: '單字加一句英文', className: 'justify-start px-3 py-1.5 text-left text-balance' },
  { value: 'mixed', label: '單字、句子、發音換著問', className: 'justify-start px-3 py-1.5 text-left text-balance' },
]

export function ReviewStyleSelect({ className }: { className?: string }) {
  const [chosen, setChosen] = useState(reviewStyle)

  function choose(style: ReviewStyle) {
    setReviewStyle(style)
    setChosen(style)
  }

  return (
    <div className={className}>
      <span aria-hidden>複習時</span>
      <ChoiceCells label="複習時" className="mt-1 grid" choices={styles} chosen={chosen} onChoose={choose} />
    </div>
  )
}

import { useState } from 'react'
import { ChoiceCells, type Choice } from '@/components/choice-cells'
import { setTextSize, textSize, type TextSize } from '@/lib/text-size'
import { cn } from '@/lib/utils'

const sizes: Choice<TextSize>[] = [
  { value: 'normal', label: '一般', className: 'whitespace-nowrap text-base' },
  { value: 'large', label: '大一點', className: 'whitespace-nowrap text-lg' },
  { value: 'largest', label: '最大', className: 'whitespace-nowrap text-xl' },
]

export function TextSizeSelect({ className }: { className?: string }) {
  const [chosen, setChosen] = useState(textSize)

  function choose(size: TextSize) {
    setTextSize(size)
    setChosen(size)
  }

  return (
    <div className={cn('flex flex-wrap items-center gap-x-4 gap-y-1', className)}>
      <span aria-hidden>字的大小</span>
      <ChoiceCells label="字的大小" className="flex *:px-2 sm:*:px-3" choices={sizes} chosen={chosen} onChoose={choose} />
    </div>
  )
}

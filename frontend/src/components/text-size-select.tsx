import { useId, useState } from 'react'
import { setTextSize, textSize, type TextSize } from '@/lib/text-size'
import { cn } from '@/lib/utils'

const sizes: { value: TextSize; label: string; look: string }[] = [
  { value: 'normal', label: '一般', look: 'text-base' },
  { value: 'large', label: '大一點', look: 'text-lg' },
  { value: 'largest', label: '最大', look: 'text-xl' },
]

export function TextSizeSelect({ className }: { className?: string }) {
  const name = useId()
  const [chosen, setChosen] = useState(textSize)

  function choose(size: TextSize) {
    setTextSize(size)
    setChosen(size)
  }

  return (
    <div role="radiogroup" aria-label="字的大小" className={cn('flex flex-wrap items-center gap-x-4 gap-y-1', className)}>
      <span aria-hidden>字的大小</span>
      <div className="flex border">
        {sizes.map(({ value, label, look }) => (
          <label
            key={value}
            className={cn('relative flex h-11 cursor-pointer items-center px-3 whitespace-nowrap not-first:border-l hover:bg-muted has-checked:bg-primary has-checked:font-bold has-checked:text-primary-foreground has-focus-visible:ring-[3px] has-focus-visible:ring-ring/50', look)}
          >
            <input type="radio" name={name} className="absolute inset-0 cursor-pointer opacity-0" checked={value === chosen} onChange={() => choose(value)} />
            {label}
          </label>
        ))}
      </div>
    </div>
  )
}

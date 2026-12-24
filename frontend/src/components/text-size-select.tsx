import { useId, useState } from 'react'
import { Label } from '@/components/ui/label'
import { setTextSize, textSize, type TextSize } from '@/lib/text-size'

const sizes: { value: TextSize; label: string }[] = [
  { value: 'normal', label: '一般' },
  { value: 'large', label: '大一點' },
  { value: 'largest', label: '最大' },
]

export function TextSizeSelect() {
  const id = useId()
  const [chosen, setChosen] = useState(textSize)

  function choose(size: TextSize) {
    setTextSize(size)
    setChosen(size)
  }

  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
      <Label htmlFor={id} className="text-base font-normal">
        字的大小
      </Label>
      <select
        id={id}
        className="h-11 max-w-full border bg-background px-3 outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
        value={chosen}
        onChange={(event) => choose(event.target.value as TextSize)}
      >
        {sizes.map(({ value, label }) => (
          <option key={value} value={value}>
            {label}
          </option>
        ))}
      </select>
    </div>
  )
}

import { useId } from 'react'
import { cn } from '@/lib/utils'

export const cellFrame = 'gap-px border bg-border'
export const choiceCell =
  'relative flex min-h-11 cursor-pointer items-center justify-center bg-background px-2 text-center hover:bg-muted has-checked:bg-primary has-checked:font-bold has-checked:text-primary-foreground has-focus-visible:z-10 has-focus-visible:ring-[3px] has-focus-visible:ring-ring/50'
export const cellInput = 'absolute inset-0 cursor-pointer opacity-0'

export type Choice<Value> = { value: Value; label: string; spoken?: string; className?: string }

type ChoiceCellsProps<Value> = { label: string; choices: Choice<Value>[]; chosen: Value | undefined; className?: string; onChoose: (value: Value) => void }

export function ChoiceCells<Value extends string | number>({ label, choices, chosen, className, onChoose }: ChoiceCellsProps<Value>) {
  const name = useId()
  return (
    <div role="radiogroup" aria-label={label} className={cn(cellFrame, className)}>
      {choices.map(({ value, label: text, spoken, className: look }) => (
        <label key={value} className={cn(choiceCell, look)}>
          <input type="radio" name={name} aria-label={spoken} className={cellInput} checked={value === chosen} onChange={() => onChoose(value)} />
          {text}
        </label>
      ))}
    </div>
  )
}

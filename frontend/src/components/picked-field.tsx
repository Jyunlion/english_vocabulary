import { useRef, useState } from 'react'
import { CalendarDays, Clock } from 'lucide-react'
import { cn } from '@/lib/utils'

type PickedFieldProps = { id: string; type: 'date' | 'time'; value: string; shown: string; min?: string; required?: boolean; onChange: (value: string) => void }

export function PickedField({ id, type, value, shown, min, required, onChange }: PickedFieldProps) {
  const isPressed = useRef(false)
  const [isTyping, setIsTyping] = useState(false)
  const Icon = type === 'date' ? CalendarDays : Clock
  return (
    <span className="relative inline-flex min-h-11 items-center gap-2 border bg-background px-3 hover:bg-muted has-focus-visible:ring-[3px] has-focus-visible:ring-ring/50">
      <Icon aria-hidden className="size-5 shrink-0" />
      <span aria-hidden className={cn('tabular-nums', value && 'font-bold', isTyping && 'min-w-24')}>
        {shown}
      </span>
      <input
        id={id}
        type={type}
        min={min}
        required={required}
        value={value}
        className={cn('absolute inset-0 size-full min-w-0 cursor-pointer bg-background px-3 outline-none', !isTyping && 'opacity-0')}
        onPointerDown={() => (isPressed.current = true)}
        onFocus={() => setIsTyping(!isPressed.current)}
        onBlur={() => {
          isPressed.current = false
          setIsTyping(false)
        }}
        onKeyDown={() => setIsTyping(true)}
        onClick={({ currentTarget }) => openPicker(currentTarget)}
        onChange={(event) => onChange(event.target.value)}
      />
    </span>
  )
}

function openPicker(field: HTMLInputElement) {
  try {
    field.showPicker()
  } catch {
    field.focus()
  }
}

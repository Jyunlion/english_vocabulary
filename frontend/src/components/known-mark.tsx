import { Check } from 'lucide-react'

export function KnownMark() {
  return (
    <span aria-hidden className="grid size-5 shrink-0 place-items-center rounded-full border-2 border-foreground">
      <Check className="size-3" strokeWidth={4} />
    </span>
  )
}

import { Check } from 'lucide-react'

export function DoneMark() {
  return (
    <span aria-hidden className="grid size-5 shrink-0 place-items-center rounded-full bg-foreground text-background">
      <Check className="size-3.5" strokeWidth={3} />
    </span>
  )
}

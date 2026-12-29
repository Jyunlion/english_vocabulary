import { Check } from 'lucide-react'

export function DoneTitle({ children }: { children: string }) {
  return (
    <h1 className="flex items-start gap-3 text-3xl leading-snug font-bold">
      <span aria-hidden className="mt-1 grid size-9 shrink-0 place-items-center rounded-full bg-foreground text-background">
        <Check className="size-6" strokeWidth={3} />
      </span>
      {children}
    </h1>
  )
}

import type { ReactNode } from 'react'
import { ChevronDown, X, type LucideIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'

const lineClass = 'flex min-h-12 w-full cursor-pointer list-none items-center gap-3 pr-12 text-left outline-none hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring/50'

type NoteLineProps = { Icon: LucideIcon; title: string; dismissLabel: string; onDismiss: () => void; onClick?: () => void; children?: ReactNode }

export function NoteLine({ Icon, title, dismissLabel, onDismiss, onClick, children }: NoteLineProps) {
  return (
    <section className="relative border-y [&+section]:border-t-0">
      {onClick ? (
        <button type="button" className={lineClass} onClick={onClick}>
          <Icon aria-hidden className="size-5 shrink-0" />
          {title}
        </button>
      ) : (
        <details className="group/note">
          <summary className={lineClass}>
            <Icon aria-hidden className="size-5 shrink-0" />
            <h2 className="group-open/note:font-bold">{title}</h2>
            <ChevronDown aria-hidden className="size-5 shrink-0 group-open/note:rotate-180" />
          </summary>
          <div className="pb-3">{children}</div>
        </details>
      )}
      <Button variant="ghost" size="icon" className="absolute top-0.5 right-0 size-11" aria-label={dismissLabel} onClick={onDismiss}>
        <X aria-hidden className="size-5" />
      </Button>
    </section>
  )
}

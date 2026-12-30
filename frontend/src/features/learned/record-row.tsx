import type { ReactNode, Ref } from 'react'
import { ChevronDown } from 'lucide-react'
import { KeptDetails } from '@/components/kept-details'

export const recordRow = 'flex min-h-14 items-center gap-3 py-2 outline-none hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring/50'
export const recordFigure = 'shrink-0 font-bold tabular-nums'

type RecordRowProps = { name: string; title: string; figure?: string; startsOpen?: boolean; ref?: Ref<HTMLDetailsElement>; children: ReactNode }

export function RecordRow({ name, title, figure, startsOpen, ref, children }: RecordRowProps) {
  return (
    <KeptDetails
      name={name}
      ref={ref}
      startsOpen={startsOpen}
      className="group/record scroll-mb-[calc(var(--bottom-nav,0px)+1rem)] border-b"
      summary={
        <summary className={`${recordRow} cursor-pointer list-none`}>
          <h2 className="flex-1 group-open/record:font-bold">{title}</h2>
          {figure && <span className={recordFigure}>{figure}</span>}
          <ChevronDown aria-hidden className="size-5 shrink-0 group-open/record:rotate-180" />
        </summary>
      }
    >
      <div className="mt-1 mb-5 ml-4 space-y-4">{children}</div>
    </KeptDetails>
  )
}

export function FigureLine({ name, figure }: { name: string; figure: string }) {
  return (
    <p className="flex justify-between gap-3">
      {name} <span className="shrink-0 tabular-nums">{figure}</span>
    </p>
  )
}

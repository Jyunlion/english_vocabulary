import type { ReactNode } from 'react'
import { ChevronDown, ChevronRight, X, type LucideIcon } from 'lucide-react'
import { Link } from 'react-router'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

const cellClass = 'relative min-w-0 grow basis-2/5 lg:basis-1/6 bg-background has-[details[open]]:basis-full'
const faceClass = 'flex h-full min-h-16 w-full cursor-pointer flex-col justify-between px-2.5 py-2 text-left leading-snug outline-none hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:ring-inset'

export function Tiles({ children }: { children: ReactNode }) {
  return <div className="flex flex-wrap gap-px border bg-border lg:col-span-full">{children}</div>
}

type FaceProps = { Icon: LucideIcon; children: ReactNode }

function Face({ Icon, Sign, children }: FaceProps & { Sign?: LucideIcon }) {
  return (
    <>
      <div>{children}</div>
      <div className="mt-1 flex justify-between">
        <Icon aria-hidden className="size-5" />
        {Sign && <Sign aria-hidden className="size-5 group-open/tile:rotate-180" />}
      </div>
    </>
  )
}

export function TileLink({ to, state, ...face }: FaceProps & { to: string; state?: unknown }) {
  return (
    <div className={cellClass}>
      <Link to={to} state={state} className={faceClass}>
        <Face {...face} Sign={ChevronRight} />
      </Link>
    </div>
  )
}

export function TileButton({ onClick, dismiss, ...face }: FaceProps & { onClick: () => void; dismiss?: ReactNode }) {
  return (
    <div className={dismiss ? `${cellClass} pr-11` : cellClass}>
      <button type="button" className={faceClass} onClick={onClick}>
        <Face {...face} />
      </button>
      {dismiss}
    </div>
  )
}

export function TileFold({ Icon, title, id, children }: { Icon: LucideIcon; title: string; id?: string; children: ReactNode }) {
  return (
    <section className={cellClass}>
      <details id={id} className="group/tile h-full">
        <summary className={cn(faceClass, 'list-none group-open/tile:h-auto group-open/tile:min-h-16')}>
          <Face Icon={Icon} Sign={ChevronDown}>
            <h2 className="group-open/tile:font-bold">{title}</h2>
          </Face>
        </summary>
        <div className="px-2.5 pt-1 pb-4">{children}</div>
      </details>
    </section>
  )
}

export function DismissButton({ onClick, children }: { onClick: () => void; children: ReactNode }) {
  return (
    <Button variant="ghost" className="mt-2 -ml-3 h-11 text-base text-muted-foreground" onClick={onClick}>
      <X aria-hidden className="size-5" />
      {children}
    </Button>
  )
}

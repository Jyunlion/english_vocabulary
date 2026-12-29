import type { ReactNode } from 'react'
import { Undo2 } from 'lucide-react'
import { KeyHint } from '@/components/key-hint'
import { Button } from '@/components/ui/button'
import { useRoundShortcuts } from '@/lib/shortcuts'
import { fieldAtTop } from '@/lib/screen-top'
import { LeaveLink } from './leave-link'

type RoundHeaderProps = {
  leaveTo?: string
  label: string
  done: number
  total: number
  remaining: string | null
  undoLabel?: '復原' | '上一個'
  onUndo: (() => void) | null
  holdsUndoPlace?: boolean
  children?: ReactNode
}

export const roundHeader = 'flex flex-wrap items-center gap-x-2 bg-field px-3 pt-[max(0.75rem,env(safe-area-inset-top))] pb-3 sm:gap-x-4 sm:px-5'

export function RoundHeader({ leaveTo = '/', label, done, total, remaining, undoLabel = '復原', onUndo, holdsUndoPlace = false, children }: RoundHeaderProps) {
  useRoundShortcuts(leaveTo, onUndo)
  return (
    <header ref={fieldAtTop} className={roundHeader}>
      <LeaveLink to={leaveTo} />
      <div className="flex flex-[1_1_0.5rem]">
        {total > 0 && <progress className="book-progress" aria-label={label} max={total} value={done} />}
      </div>
      {remaining && <p className="shrink-0 px-2 tabular-nums max-[22rem]:px-0">{remaining}</p>}
      {!onUndo && holdsUndoPlace && (
        <Button asChild variant="ghost" className="invisible ml-auto h-11 shrink-0 px-2">
          <span aria-hidden>
            <Undo2 className="size-5" />
            {undoLabel}
            <KeyHint>Z</KeyHint>
          </span>
        </Button>
      )}
      {onUndo && (
        <Button variant="ghost" className="ml-auto h-11 shrink-0 px-2" aria-keyshortcuts="Z" onClick={onUndo}>
          <Undo2 className="size-5" />
          <span>
            {undoLabel}
            <span className="sr-only">{undoLabel === '復原' ? '上一次評分' : '單字'}</span>
          </span>
          <KeyHint>Z</KeyHint>
        </Button>
      )}
      {children && <div className="-mx-3 -mb-3 flex basis-[calc(100%+1.5rem)] justify-end px-2 sm:m-0 sm:basis-auto sm:px-0">{children}</div>}
    </header>
  )
}

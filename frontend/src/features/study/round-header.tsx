import type { ReactNode } from 'react'
import { Undo2 } from 'lucide-react'
import { KeyHint } from '@/components/key-hint'
import { Button } from '@/components/ui/button'
import { useRoundShortcuts } from '@/lib/shortcuts'
import { fieldAtTop } from '@/lib/screen-top'
import { cn } from '@/lib/utils'
import { LeaveLink } from './leave-link'

type RoundHeaderProps = {
  leaveTo?: string
  label: string
  done: number
  total: number
  remaining: ReactNode
  undoLabel?: '復原' | '上一個'
  onUndo: (() => void) | null
  holdsUndoPlace?: boolean
  children?: ReactNode
}

export const roundHeader = '@container/round flex flex-wrap items-center gap-x-2 bg-field px-3 pt-[max(0.75rem,env(safe-area-inset-top))] pb-3 sm:gap-x-4 sm:px-5'

const narrow = {
  break: '@max-[18.25rem]/round:block',
  progress: '@max-[18.25rem]/round:order-2 @max-[18.25rem]/round:mt-2.5 @max-[18.25rem]/round:mb-1 @max-[18.25rem]/round:self-center @max-[18.25rem]/round:px-1',
  tools: '@max-[18.25rem]/round:order-3 @max-[18.25rem]/round:-my-2 @max-[18.25rem]/round:mx-0 @max-[18.25rem]/round:basis-auto @max-[18.25rem]/round:px-0',
}

export function RoundHeader({ leaveTo = '/', label, done, total, remaining, undoLabel = '復原', onUndo, holdsUndoPlace = false, children }: RoundHeaderProps) {
  useRoundShortcuts(leaveTo, onUndo)
  const isCrowded = total > 0 && Boolean(remaining)
  const isAlone = !remaining && !onUndo && !holdsUndoPlace && !children
  return (
    <header ref={fieldAtTop} className={roundHeader}>
      <LeaveLink to={leaveTo} />
      {isCrowded && <span aria-hidden data-row-break className={cn('order-1 hidden basis-full', narrow.break)} />}
      <div className={cn('flex flex-[1_1_0.5rem]', isCrowded && narrow.progress)}>
        {total > 0 && <progress className={cn('book-progress', isAlone && 'mr-2 sm:mr-3')} aria-label={label} max={total} value={done} />}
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
      {children && <div className={cn('-mx-3 -mb-3 flex basis-[calc(100%+1.5rem)] justify-end px-2 sm:m-0 sm:basis-auto sm:px-0', isCrowded && narrow.tools)}>{children}</div>}
    </header>
  )
}

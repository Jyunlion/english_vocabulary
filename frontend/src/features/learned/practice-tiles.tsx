import { useId, type CSSProperties, type ReactNode } from 'react'
import { ChevronDown, ChevronRight, Headphones, List, LockKeyhole, type LucideIcon } from 'lucide-react'
import { Link } from 'react-router'
import { Button } from '@/components/ui/button'
import { fromLearned } from '@/features/book/api'
import { useKeptChoice } from '@/lib/use-kept-choice'
import { cn } from '@/lib/utils'
import { listeningPath, practiceLeft } from './kept-practice'

export type PracticeSet = {
  practice: string
  title: string
  count: number
  practiceCount?: number
  practiceLabel?: string
  sample?: string
  hasSound?: boolean
  extra?: ReactNode
  items?: ReactNode[]
}
export type PracticeTile = PracticeSet & { sign: LucideIcon | string }

const cell = 'relative -mr-px -mb-px border'
const tileRow = 'flex min-h-14 items-center gap-2 px-2.5 py-1.5 leading-snug text-balance @max-[20rem]:gap-1.5 @max-[20rem]:px-2'
const focused = 'outline-none focus-visible:z-20 focus-visible:ring-[3px] focus-visible:ring-ring/50'
const opened = 'z-10 border-foreground outline-2 -outline-offset-2 outline-foreground after:absolute after:top-full after:left-1/2 after:z-10 after:-translate-x-1/2 after:border-x-8 after:border-t-8 after:border-x-transparent after:border-t-foreground'

const mostNarrowDays = 4
const rowsOfDays = (count: number) => ({ '--in-row': count, '--in-narrow-row': count > mostNarrowDays ? Math.ceil(count / 2) : count }) as CSSProperties

function startLabel({ practice, count, practiceCount = count, practiceLabel }: PracticeSet) {
  const left = practiceLeft(practice)
  if (left > 0) return `接著練，還剩 ${left} 個`
  return practiceLabel ?? (count > practiceCount ? `練習 ${count} 個裡的 ${practiceCount} 個` : `練習這 ${practiceCount} 個`)
}

function withoutLoneTile(count: number, widths: number[]) {
  return widths.find((inRow) => count >= inRow && count % inRow !== 1) ?? Math.min(count, widths[0])
}

export type RowWidths = { widths?: number[]; wideWidths?: number[] }

export function TileGrid({ count, widths = [4, 3], wideWidths = widths, className, children }: RowWidths & { count: number; className?: string; children: ReactNode }) {
  const inRow = { '--in-row': withoutLoneTile(count, widths), '--in-wide-row': withoutLoneTile(count, wideWidths) } as CSSProperties
  return (
    <div className={cn('@container', className)}>
      <ul style={inRow} className="grid grid-flow-row-dense grid-cols-2 pr-px pb-px @max-[16rem]:grid-cols-1 @min-[36rem]:grid-cols-[repeat(var(--in-row),minmax(0,1fr))] @min-[58rem]:grid-cols-[repeat(var(--in-wide-row),minmax(0,1fr))]">
        {children}
      </ul>
    </div>
  )
}

const lastAlone = 'last:odd:col-span-2 @max-[16rem]:last:odd:col-span-1 @min-[36rem]:last:odd:col-span-1'

type PracticeLinkProps = { to: string; sign: LucideIcon | string; title: string; spoken: string; figure?: string | number; isStarted?: boolean; state?: object }

export function PracticeLink({ to, state, sign, title, spoken, figure, isStarted = false }: PracticeLinkProps) {
  return (
    <li className={cn('grid', lastAlone)}>
      <Link to={to} state={{ ...fromLearned, ...state }} className={cn(cell, focused, tileRow, 'hover:z-10 hover:border-foreground', isStarted && 'bg-field')}>
        <Sign sign={sign} />
        <span className="flex-1">
          {title}
          <span className="sr-only">，{spoken}</span>
        </span>
        {figure === undefined ? (
          <ChevronRight aria-hidden className="size-4 shrink-0" />
        ) : (
          <span aria-hidden className="text-muted-foreground tabular-nums">
            {figure}
          </span>
        )}
      </Link>
    </li>
  )
}

export function LockedPractice({ title, done, total }: { title: string; done: number; total: number }) {
  return (
    <li className={cn('grid', lastAlone)}>
      <p className={cn(cell, tileRow, 'border-dashed text-muted-foreground')}>
        <Sign sign={LockKeyhole} />
        <span className="flex-1">
          <span className="sr-only">學滿 {total} 個，開放</span>
          {title}
        </span>
        <span className="sr-only">，學過 {done} 個</span>
        <span aria-hidden className="tabular-nums">
          {done} / {total}
        </span>
      </p>
    </li>
  )
}

function Sign({ sign: Icon }: { sign: LucideIcon | string }) {
  if (typeof Icon !== 'string') return <Icon aria-hidden className="size-5 shrink-0" />
  return (
    <span aria-hidden lang="en" className="w-5 shrink-0 text-center text-sm leading-[0.95] font-bold">
      {Icon}
    </span>
  )
}

export function PracticeTiles({ tiles, ...widths }: RowWidths & { tiles: PracticeTile[] }) {
  return (
    <TileGrid count={tiles.length} {...widths}>
      {tiles.map((tile) => {
        const { practice, title, sign, count, practiceCount = count } = tile
        const left = practiceLeft(practice)
        return <PracticeLink key={practice} to={`/practice/${practice}`} sign={sign} title={title} spoken={startLabel(tile)} figure={left > 0 ? `剩 ${left}` : practiceCount} isStarted={left > 0} />
      })}
    </TileGrid>
  )
}

export function PracticeLists({ sets }: { sets: PracticeTile[] }) {
  const listed = sets.filter(({ items, extra }) => items?.length || extra)
  const [shown, toggleLists] = useKeptChoice('lists')
  const [open, toggle] = useKeptChoice('list', listed.length === 1 ? listed[0].practice : null)
  if (listed.length === 0) return null
  const isShown = shown !== null
  return (
    <section className="mb-7 border-y lg:col-span-full">
      <h2>
        <button type="button" aria-expanded={isShown} className={cn(focused, 'flex min-h-12 w-full items-center gap-3 text-left hover:bg-muted', isShown && 'font-bold')} onClick={() => toggleLists('lists')}>
          <List aria-hidden className="size-5 shrink-0" />
          <span className="flex-1">看清單</span>
          <ChevronDown aria-hidden className={cn('size-5 shrink-0', isShown && 'rotate-180')} />
        </button>
      </h2>
      {isShown && (
        <TileGrid count={listed.length} wideWidths={[5, 4, 3]} className="mt-1 mb-4">
          {listed.map((set) => (
            <ListTile key={set.practice} set={set} isOpen={open === set.practice} onToggle={() => toggle(set.practice)} />
          ))}
        </TileGrid>
      )}
    </section>
  )
}

function ListTile({ set, isOpen, onToggle }: { set: PracticeSet; isOpen: boolean; onToggle: () => void }) {
  const panelId = useId()
  const figure = set.items?.length ?? set.count
  return (
    <li className="contents">
      <h3 className="contents">
        <button type="button" aria-expanded={isOpen} aria-controls={isOpen ? panelId : undefined} className={cn(cell, focused, tileRow, 'text-left hover:z-10 hover:border-foreground', isOpen && opened, isOpen && 'font-bold')} onClick={onToggle}>
          <span className="flex-1">
            <span className="sr-only">看</span>
            {set.title}
          </span>
          <span className="sr-only">，{figure} 個</span>
          <span aria-hidden className="flex items-center gap-1 font-normal text-muted-foreground tabular-nums">
            {figure}
            <ChevronDown className={cn('size-4 shrink-0', isOpen && 'rotate-180')} />
          </span>
        </button>
      </h3>
      {isOpen && <PracticePanel id={panelId} set={set} />}
    </li>
  )
}

function PracticePanel({ id, set }: { id: string; set: PracticeSet }) {
  const { practice, count, practiceCount = count, sample, hasSound = false, extra, items = [] } = set
  return (
    <div id={id} className="col-span-full mt-px mb-4 border-t-2 border-b border-t-foreground pt-4 pl-3">
      {sample && (
        <p lang="en" className="mb-3 text-muted-foreground">
          {sample}
        </p>
      )}
      <div className="mb-3 flex flex-wrap gap-2 empty:hidden">
        {practiceCount > 0 && (
          <Button asChild variant="outline" className="h-11 text-base">
            <Link to={`/practice/${practice}`} state={fromLearned}>
              {startLabel(set)}
            </Link>
          </Button>
        )}
        {hasSound && (
          <Button asChild variant="outline" className="h-11 text-base">
            <Link to={listeningPath(practice)}>
              <Headphones aria-hidden className="size-5" />
              連續播放
            </Link>
          </Button>
        )}
      </div>
      {extra}
      {items.length > 0 && (
        <ul className="border-t">
          {items.map((item, index) => (
            <li key={index} className="border-b last:border-b-0">
              {item}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

export type PracticeDay = PracticeSet & { shortTitle: string }

export function PracticeDays({ days }: { days: PracticeDay[] }) {
  const [open, toggle] = useKeptChoice('days', days.length === 1 ? days[0].practice : null)
  return (
    <div className="@container">
      <ul style={rowsOfDays(days.length)} className="grid grid-flow-row-dense grid-cols-[repeat(var(--in-row),minmax(0,1fr))] pr-px pb-px @max-[20rem]:grid-cols-[repeat(var(--in-narrow-row),minmax(0,1fr))]">
        {days.map((day) => (
          <Day key={day.practice} day={day} isOpen={open === day.practice} onToggle={() => toggle(day.practice)} />
        ))}
      </ul>
    </div>
  )
}

function Day({ day, isOpen, onToggle }: { day: PracticeDay; isOpen: boolean; onToggle: () => void }) {
  const panelId = useId()
  const left = practiceLeft(day.practice)
  return (
    <li className="contents">
      <h3 className="contents">
        <button
          type="button"
          aria-expanded={isOpen}
          aria-controls={isOpen ? panelId : undefined}
          className={cn(cell, focused, 'flex min-h-15 flex-col items-center justify-center leading-tight hover:z-10 hover:border-foreground', left > 0 && 'bg-field', isOpen && opened)}
          onClick={onToggle}
        >
          <span className="sr-only">
            {day.title}，{left > 0 ? `還剩 ${left} 個` : `${day.count} 個`}
          </span>
          <span aria-hidden className="text-sm text-muted-foreground tabular-nums">
            {day.shortTitle}
          </span>
          <span aria-hidden className="mt-1 flex items-center font-bold tabular-nums">
            {left > 0 ? `剩 ${left}` : day.count}
            <ChevronDown aria-hidden className={cn('size-4 shrink-0 text-muted-foreground', isOpen && 'rotate-180')} />
          </span>
        </button>
      </h3>
      {isOpen && <PracticePanel id={panelId} set={day} />}
    </li>
  )
}

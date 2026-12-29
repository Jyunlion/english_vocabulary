import { useId, type CSSProperties, type ReactNode } from 'react'
import { ChevronDown, Headphones, type LucideIcon } from 'lucide-react'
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
const focused = 'outline-none focus-visible:z-20 focus-visible:ring-[3px] focus-visible:ring-ring/50'
const opened = 'z-10 border-foreground outline-2 -outline-offset-2 outline-foreground after:absolute after:top-full after:left-1/2 after:z-10 after:-translate-x-1/2 after:border-x-8 after:border-t-8 after:border-x-transparent after:border-t-foreground'

const evenRow = 'lg:grid-cols-[repeat(auto-fill,minmax(max(6.75rem,calc(100%/var(--in-row)-1px)),1fr))]'
const rowOf = (count: number) => ({ '--in-row': count }) as CSSProperties

function startLabel({ practice, count, practiceCount = count, practiceLabel }: PracticeSet) {
  const left = practiceLeft(practice)
  if (left > 0) return `接著練，還剩 ${left} 個`
  return practiceLabel ?? `${count > practiceCount ? '練習其中' : '練習這'} ${practiceCount} 個`
}

export function PracticeTiles({ name, tiles, inRow }: { name: string; tiles: PracticeTile[]; inRow: number }) {
  const [open, toggle] = useKeptChoice(name)
  return (
    <ul style={rowOf(inRow)} className={`grid grid-flow-row-dense grid-cols-[repeat(auto-fill,minmax(6.75rem,1fr))] pr-px pb-px ${evenRow}`}>
      {tiles.map((tile) => (
        <Tile key={tile.practice} tile={tile} isOpen={open === tile.practice} onToggle={() => toggle(tile.practice)} />
      ))}
    </ul>
  )
}

function Tile({ tile, isOpen, onToggle }: { tile: PracticeTile; isOpen: boolean; onToggle: () => void }) {
  const panelId = useId()
  const { practice, title, sign: Sign, count, practiceCount = count } = tile
  const hasPanel = Boolean(tile.items?.length || tile.extra)
  const canStart = practiceCount > 0
  const left = practiceLeft(practice)
  const figure = left > 0 ? `剩 ${left}` : count
  return (
    <li className="contents">
      <div className={cn(cell, 'presses flex min-h-19 flex-col px-2 pb-1.5 hover:z-10 hover:border-foreground', left > 0 && 'bg-field', isOpen && opened)}>
        <div className="flex h-11 items-center justify-between gap-1">
          {typeof Sign === 'string' ? (
            <span aria-hidden lang="en" className="font-bold whitespace-nowrap">
              {Sign}
            </span>
          ) : (
            <Sign aria-hidden className="size-5 shrink-0" />
          )}
          {hasPanel ? (
            <button
              type="button"
              aria-expanded={isOpen}
              aria-controls={isOpen ? panelId : undefined}
              aria-label={`看${title}，${count} 個`}
              className={cn('z-10 -mr-2 flex h-11 min-w-14 items-center justify-end gap-0.5 pr-1.5 text-muted-foreground tabular-nums hover:text-foreground', focused, !canStart && 'after:absolute after:inset-0')}
              onClick={onToggle}
            >
              {figure}
              <ChevronDown aria-hidden className={cn('size-4 shrink-0', isOpen && 'rotate-180')} />
            </button>
          ) : (
            <span aria-hidden className="text-muted-foreground tabular-nums">
              {figure}
            </span>
          )}
        </div>
        <h3 className={cn('leading-snug', isOpen && 'font-bold')}>
          {canStart ? (
            <Link to={`/practice/${practice}`} state={fromLearned} className={cn('after:absolute after:inset-0', focused, 'focus-visible:ring-0 focus-visible:after:ring-[3px] focus-visible:after:ring-ring/50')}>
              {title}
              <span className="sr-only">，{startLabel(tile)}</span>
            </Link>
          ) : (
            title
          )}
        </h3>
      </div>
      {isOpen && <PracticePanel id={panelId} set={tile} />}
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
    <ul style={rowOf(days.length)} className="grid grid-flow-row-dense grid-cols-[repeat(auto-fit,minmax(2.875rem,1fr))] pr-px pb-px lg:grid-cols-[repeat(var(--in-row),minmax(0,1fr))]">
      {days.map((day) => (
        <Day key={day.practice} day={day} isOpen={open === day.practice} onToggle={() => toggle(day.practice)} />
      ))}
    </ul>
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

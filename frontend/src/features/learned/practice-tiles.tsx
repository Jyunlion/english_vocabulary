import { useId, type CSSProperties, type ReactNode } from 'react'
import { ChevronDown, ChevronRight, Headphones, List, LockKeyhole, Play, type LucideIcon } from 'lucide-react'
import { Link } from 'react-router'
import { Button } from '@/components/ui/button'
import { fromLearned } from '@/features/book/api'
import { selected } from '@/features/book/selected'
import { useKeptChoice } from '@/lib/use-kept-choice'
import { cn } from '@/lib/utils'
import { listeningPath, practiceLeft } from './kept-practice'
import { readyTiles } from './kept-tiles'
import { PracticeSketch, type SketchName } from './practice-sketch'

export type PracticeSet = {
  practice: string
  title: string
  count: number
  practiceCount?: number
  practiceLabel?: string
  hasSound?: boolean
  extra?: ReactNode
  items?: ReactNode[]
}
export type RepairTile = PracticeSet & { sign: LucideIcon }
export type ChangeTile = PracticeSet & { sketch: SketchName }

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

export function TileGrid({ count, widths = [4, 3], wideWidths = widths, isApart = false, className, children }: RowWidths & { count: number; isApart?: boolean; className?: string; children: ReactNode }) {
  const inRow = { '--in-row': withoutLoneTile(count, widths), '--in-wide-row': withoutLoneTile(count, wideWidths) } as CSSProperties
  return (
    <div className={cn('@container', className)}>
      <ul style={inRow} className={cn('grid grid-flow-row-dense grid-cols-2 @max-[16rem]:grid-cols-1 @min-[36rem]:grid-cols-[repeat(var(--in-row),minmax(0,1fr))] @min-[58rem]:grid-cols-[repeat(var(--in-wide-row),minmax(0,1fr))]', isApart ? 'gap-2' : 'pr-px pb-px')}>
        {children}
      </ul>
    </div>
  )
}

const lastAlone = 'last:odd:col-span-2 @max-[16rem]:last:odd:col-span-1 @min-[36rem]:last:odd:col-span-1'

type PracticeLinkProps = { to: string; sign: LucideIcon; title: string; spoken: string; figure?: string | number; isStarted?: boolean; state?: object }

export function PracticeLink({ to, state, sign: Sign, title, spoken, figure, isStarted = false }: PracticeLinkProps) {
  return (
    <li className={cn('grid', lastAlone)}>
      <Link to={to} state={{ ...fromLearned, ...state }} className={cn(cell, focused, tileRow, 'hover:z-10 hover:border-foreground', isStarted && 'bg-field')}>
        <Sign aria-hidden className="size-5 shrink-0" />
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
        <LockKeyhole aria-hidden className="size-5 shrink-0" />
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

export const challengesPlace = 'mb-5 lg:col-span-full'
export const repairTile = 'min-h-21 border'
export const changeTile = '-mr-px -mb-px min-h-18 border'

type PracticeStart = { to: string; spoken: string; figure: string | number; isStarted: boolean }

function startOf(set: PracticeSet): PracticeStart {
  const { practice, count, practiceCount = count } = set
  const left = practiceLeft(practice)
  return { to: `/practice/${practice}`, spoken: startLabel(set), figure: left > 0 ? `剩 ${left}` : practiceCount, isStarted: left > 0 }
}

export function RepairTiles({ tiles, ...widths }: RowWidths & { tiles: RepairTile[] }) {
  return (
    <TileGrid count={tiles.length} isApart {...widths}>
      {tiles.map((tile) => {
        const { to, spoken, figure, isStarted } = startOf(tile)
        const Sign = tile.sign
        return (
          <li key={tile.practice} className={cn('grid', lastAlone)}>
            <Link to={to} state={fromLearned} className={cn(repairTile, focused, 'relative flex flex-col justify-between gap-1 px-3 py-2 font-bold hover:border-foreground', isStarted && 'bg-field')}>
              <span aria-hidden className="flex items-center justify-between text-3xl leading-none tabular-nums">
                {figure}
                <Sign className="size-5 shrink-0" />
              </span>
              <span className="leading-snug text-balance">
                {tile.title}
                <span className="sr-only">，{spoken}</span>
              </span>
            </Link>
          </li>
        )
      })}
    </TileGrid>
  )
}

export function ChangeTiles({ tiles, ...widths }: RowWidths & { tiles: ChangeTile[] }) {
  return (
    <TileGrid count={tiles.length} {...widths}>
      {tiles.map((tile) => {
        const { to, spoken, figure, isStarted } = startOf(tile)
        return (
          <li key={tile.practice} className={cn('grid', lastAlone)}>
            <Link to={to} state={fromLearned} className={cn(changeTile, focused, 'relative flex min-w-0 flex-col justify-between gap-1 px-2.5 py-2 @max-[20rem]:px-2 hover:z-10 hover:border-foreground', isStarted && 'bg-field')}>
              <PracticeSketch of={tile.sketch} />
              <span className="flex items-baseline gap-1 leading-snug">
                <span className="flex-1 text-balance">
                  {tile.title}
                  <span className="sr-only">，{spoken}</span>
                </span>
                <span aria-hidden className="shrink-0 text-sm text-muted-foreground tabular-nums">
                  {figure}
                </span>
              </span>
            </Link>
          </li>
        )
      })}
    </TileGrid>
  )
}

type TileGroupProps<Tile> = RowWidths & { title: string; tiles: Tile[]; recommended?: string; className?: string; Tiles: (props: RowWidths & { tiles: Tile[] }) => ReactNode }

export function TileGroup<Tile extends PracticeSet>({ title, tiles, recommended, className, Tiles, ...widths }: TileGroupProps<Tile>) {
  const ready = readyTiles(tiles, recommended)
  const listed = tiles.filter(({ items, extra }) => items?.length || extra)
  const [choice, toggleLists] = useKeptChoice(`lists ${title}`)
  if (ready.length + listed.length === 0) return null
  const showsLists = listed.length > 0 && (choice !== null || ready.length === 0)
  return (
    <section className={cn('mb-5', className)}>
      <div className={groupHeading}>
        <h2 className="text-lg leading-snug font-bold">{title}</h2>
        {listed.length > 0 && ready.length > 0 && (
          <ViewSwitch title={title} showsLists={showsLists} onSwitch={() => toggleLists('lists')} />
        )}
      </div>
      {showsLists ? <PracticeLists name={title} sets={listed} {...widths} /> : <Tiles tiles={ready} {...widths} />}
    </section>
  )
}

export const groupHeading = 'mb-1 flex min-h-11 items-center justify-between gap-x-4'

type ViewSwitchProps = { title: string; showsLists: boolean; onSwitch: () => void }

function ViewSwitch({ title, showsLists, onSwitch }: ViewSwitchProps) {
  const views = [
    { label: '練習', isShown: !showsLists, Icon: Play },
    { label: '清單', isShown: showsLists, Icon: List },
  ]
  return (
    <div role="group" aria-label={`${title}的顯示方式`} className="flex shrink-0">
      {views.map(({ label, isShown, Icon }) => (
        <button
          key={label}
          type="button"
          aria-pressed={isShown}
          aria-label={`${title}的${label}`}
          className={cn(focused, 'relative -ml-px flex min-h-11 items-center gap-1.5 border px-3 first:ml-0', isShown ? selected : 'text-muted-foreground hover:bg-muted hover:text-foreground')}
          onClick={isShown ? undefined : onSwitch}
        >
          <Icon aria-hidden className="size-4 shrink-0" />
          {label}
        </button>
      ))}
    </div>
  )
}

function PracticeLists({ name, sets, ...widths }: RowWidths & { name: string; sets: PracticeSet[] }) {
  const [open, toggle] = useKeptChoice(`list ${name}`, sets.length === 1 ? sets[0].practice : null)
  return (
    <TileGrid count={sets.length} {...widths}>
      {sets.map((set) => (
        <ListTile key={set.practice} set={set} isOpen={open === set.practice} onToggle={() => toggle(set.practice)} />
      ))}
    </TileGrid>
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
  const { practice, count, practiceCount = count, hasSound = false, extra, items = [] } = set
  return (
    <div id={id} className="col-span-full mt-px mb-4 border-t-2 border-b border-t-foreground pt-4 pl-3">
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

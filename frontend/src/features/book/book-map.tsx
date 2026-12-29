import { useId, useLayoutEffect, useRef, type ReactNode, type RefObject } from 'react'
import { BookOpen, Check, MapPin } from 'lucide-react'
import { useSearchParams } from 'react-router'
import { ProgressFigure } from '@/components/progress-figure'
import { cn } from '@/lib/utils'
import { currentGroup, groupKey, groupParts, spokenProgress, tileLabel, type Group, type Progress } from './groups'
import { SectionLinks } from './section-links'

const allClosed = 'none'
const storiesId = 'stories'
const partId = (part: number) => `part-${part}`
const cell = 'relative isolate -mr-px -mb-px border outline-none focus-visible:z-20 focus-visible:ring-[3px] focus-visible:ring-ring/50'

function jumpTo(target: HTMLElement | null) {
  target?.scrollIntoView({ block: 'start' })
  target?.focus({ preventScroll: true })
}

export function BookMap({ groups, hasStories }: { groups: Group[]; hasStories: boolean }) {
  const [params, setParams] = useSearchParams()
  const map = useRef<HTMLDivElement>(null)
  const chosen = params.get('open')
  const current = currentGroup(groups)
  const studying = current && current.learnedCount < current.wordCount ? current : undefined
  const currentKey = current && groupKey(current)
  const open = chosen ?? currentKey
  const parts = groupParts(groups)
  const holdPlace = useHeldPlace(map, chosen)

  function toggle(key: string, tile: HTMLElement) {
    holdPlace(tile)
    setParams({ open: key === open ? allClosed : key }, { replace: true })
  }

  return (
    <div ref={map}>
      <nav aria-label="跳到" className="mb-10 lg:mb-8 lg:flex">
        <ul className="grid flex-[3] grid-cols-[repeat(auto-fit,minmax(2.875rem,1fr))] pr-px pb-px">
          {parts.map((part) => (
            <li key={part.part} className="contents">
              <JumpCell target={partId(part.part)} progress={part} isCurrent={part.part === studying?.part}>
                Part {part.part}
              </JumpCell>
            </li>
          ))}
          {hasStories && (
            <li className="contents">
              <JumpCell target={storiesId}>短文</JumpCell>
            </li>
          )}
        </ul>
        {studying && <CurrentPlace group={studying} onJump={() => jumpTo(map.current?.querySelector<HTMLElement>('[data-current]') ?? null)} />}
      </nav>
      {parts.map((part) => (
        <section key={part.part} className="mb-8">
          <div className="mb-3 flex flex-wrap items-baseline gap-x-2">
            <h2 id={partId(part.part)} tabIndex={-1} className="shrink-0 scroll-mt-4 text-xl font-bold outline-none">
              Part {part.part}
            </h2>
            <span className="flex-1 text-muted-foreground">{part.kind}</span>
            <ProgressFigure spoken={spokenProgress(part)} done={part.learnedCount} total={part.wordCount} />
          </div>
          <ul className="grid grid-flow-row-dense grid-cols-[repeat(auto-fill,minmax(6.25rem,1fr))] pr-px pb-px">
            {part.groups.map((group) => {
              const key = groupKey(group)
              return <Tile key={key} group={group} isOpen={key === open} isCurrent={group === studying} isChosen={key === chosen} onToggle={(tile) => toggle(key, tile)} />
            })}
          </ul>
        </section>
      ))}
    </div>
  )
}

function useHeldPlace(map: RefObject<HTMLElement | null>, chosen: string | null) {
  const held = useRef<{ tile: HTMLElement; top: number } | null>(null)

  useLayoutEffect(() => {
    queueMicrotask(() => {
      if (held.current) showPanel(held.current.tile, held.current.top)
      else map.current?.querySelector('[data-chosen]')?.scrollIntoView({ block: 'start' })
    })
  }, [map, chosen])

  return (tile: HTMLElement) => {
    held.current = { tile, top: tile.getBoundingClientRect().top }
  }
}

function showPanel(tile: HTMLElement, top: number) {
  scrollDown(tile.getBoundingClientRect().top - top)
  const panel = document.getElementById(tile.getAttribute('aria-controls') ?? '')
  if (!panel) return
  const hiddenBelow = panel.getBoundingClientRect().bottom - window.innerHeight
  if (hiddenBelow > 0) scrollDown(Math.min(hiddenBelow, tile.getBoundingClientRect().top - roomAbove))
}

const roomAbove = 16

function scrollDown(distance: number) {
  if (distance !== 0) window.scrollBy(0, distance)
}

function Learned({ learnedCount, wordCount }: Progress) {
  return <span aria-hidden className="absolute inset-y-0 left-0 -z-10 bg-field" style={{ width: `${(100 * learnedCount) / Math.max(1, wordCount)}%` }} />
}

type JumpCellProps = { target: string; progress?: Progress; isCurrent?: boolean; children: ReactNode }

function JumpCell({ target, progress, isCurrent = false, children }: JumpCellProps) {
  return (
    <button
      type="button"
      className={cn(cell, 'flex min-h-12 flex-col items-center justify-center text-sm leading-tight', isCurrent && 'z-10 border-foreground bg-foreground font-bold text-background')}
      onClick={() => jumpTo(document.getElementById(target))}
    >
      {progress && !isCurrent && <Learned {...progress} />}
      {children}
      {progress ? <Share {...progress} /> : <BookOpen aria-hidden className="mt-0.5 size-4" />}
    </button>
  )
}

function Share({ learnedCount, wordCount }: Progress) {
  return (
    <>
      <span className="sr-only">，{spokenProgress({ learnedCount, wordCount })}</span>
      <span aria-hidden className="mt-0.5 flex h-4 items-center text-xs font-normal tabular-nums">
        {learnedCount >= wordCount ? <Check strokeWidth={3} className="size-4" /> : `${Math.floor((100 * learnedCount) / wordCount)}%`}
      </span>
    </>
  )
}

function CurrentPlace({ group, onJump }: { group: Group; onJump: () => void }) {
  const { name, kind } = tileLabel(group.title)
  return (
    <button type="button" onClick={onJump} className="flex min-h-12 w-full items-center gap-3 lg:w-auto lg:flex-[2] bg-foreground px-3 py-2 text-left text-background outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">
      <MapPin aria-hidden className="size-5 shrink-0" />
      <span className="flex-1">
        正在學 <b className="inline-block">{name}</b> <span className="inline-block">{kind}</span>
      </span>
      <Figure {...group} />
    </button>
  )
}

function Figure({ learnedCount, wordCount }: Progress) {
  return (
    <>
      <span className="sr-only">，{spokenProgress({ learnedCount, wordCount })}</span>
      <span aria-hidden className="text-sm tabular-nums">
        {learnedCount > 0 && learnedCount < wordCount ? `${learnedCount} / ${wordCount}` : wordCount}
      </span>
    </>
  )
}

type TileProps = { group: Group; isOpen: boolean; isCurrent: boolean; isChosen: boolean; onToggle: (tile: HTMLElement) => void }

function Tile({ group, isOpen, isCurrent, isChosen, onToggle }: TileProps) {
  const panelId = useId()
  const { name, kind } = tileLabel(group.title)
  const isDone = group.learnedCount >= group.wordCount
  return (
    <li className="contents">
      <h3 className="contents">
        <button
          type="button"
          aria-expanded={isOpen}
          aria-controls={isOpen ? panelId : undefined}
          data-current={isCurrent || undefined}
          data-chosen={isChosen || undefined}
          className={cn(
            cell,
            'flex min-h-13 scroll-mt-4 flex-col justify-between px-2 py-1 [:only-child>h3>&]:col-span-2 text-left leading-snug hover:z-10 hover:border-foreground',
            isCurrent && 'z-10 border-foreground bg-foreground text-background',
            isOpen && 'z-10 border-foreground outline-2 -outline-offset-2 outline-foreground after:absolute after:top-full after:left-1/2 after:-translate-x-1/2 after:border-x-8 after:border-t-8 after:border-x-transparent after:border-t-foreground',
          )}
          onClick={(event) => onToggle(event.currentTarget)}
        >
          {!isCurrent && <Learned {...group} />}
          <span className={cn((isOpen || isCurrent) && 'font-bold')}>
            {name}
            {kind && <span className="sr-only"> {kind}</span>}
          </span>
          <span className={cn('flex w-full items-center justify-between', !isCurrent && 'text-muted-foreground')}>
            <Figure {...group} />
            {isDone && <Check aria-hidden strokeWidth={3} className="size-4 text-foreground" />}
            {isCurrent && (
              <>
                <span className="sr-only">，正在學</span>
                <MapPin aria-hidden className="size-4" />
              </>
            )}
          </span>
        </button>
      </h3>
      {isOpen && (
        <div id={panelId} className="col-span-full mt-px mb-4 border-t-2 border-b border-t-foreground pt-1 pl-2">
          <SectionLinks sections={group.sections} isNested />
        </div>
      )}
    </li>
  )
}

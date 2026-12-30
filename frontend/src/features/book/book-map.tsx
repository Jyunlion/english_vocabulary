import { useId, useRef, type ReactNode } from 'react'
import { flushSync } from 'react-dom'
import { BookOpen, Check, ChevronDown, MapPin } from 'lucide-react'
import { useSearchParams } from 'react-router'
import { ProgressFigure } from '@/components/progress-figure'
import { useIsWide } from '@/lib/use-is-wide'
import { cn } from '@/lib/utils'
import { currentGroup, foldedPart, groupKey, groupParts, spokenProgress, tileLabel, type Group, type Part, type Progress } from './groups'
import { SectionLinks } from './section-links'
import { openTile, tileCell, tilePanel } from './tiles'
import { useHeldPlace } from './use-held-place'
import { useUnfolded } from './use-unfolded'

const allClosed = 'none'
const storiesId = 'stories'
const partId = (part: number) => `part-${part}`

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
  const partOfStudy = parts.find(({ part }) => part === studying?.part)
  const holdPlace = useHeldPlace(map, chosen)
  const isWide = useIsWide()
  const { unfolded, unfold } = useUnfolded()

  function openGroup(key: string | null) {
    setParams((params) => {
      if (key) params.set('open', key)
      else params.delete('open')
      return params
    }, { replace: true })
  }

  function toggle(key: string, tile: HTMLElement) {
    holdPlace(tile)
    const folded = parts.find((part) => foldOf(part).groups.some((group) => groupKey(group) === key))
    if (folded) unfold(partId(folded.part), true)
    openGroup(key === open ? allClosed : key)
  }

  function foldOf(part: Part) {
    const groups = isWide ? [] : foldedPart(part, studying)
    const holdsChosen = groups.some((group) => groupKey(group) === chosen)
    return { groups, isUnfolded: holdsChosen || unfolded.includes(partId(part.part)), holdsChosen }
  }

  function toggleFold(part: Part) {
    const { isUnfolded, holdsChosen } = foldOf(part)
    if (isUnfolded && holdsChosen) openGroup(null)
    unfold(partId(part.part), !isUnfolded)
  }

  function jumpToPart(part: Part) {
    if (part !== partOfStudy && foldOf(part).groups.length > 0) flushSync(() => unfold(partId(part.part), true))
    jumpTo(document.getElementById(partId(part.part)))
  }

  return (
    <div ref={map}>
      <nav aria-label="跳到" className="mb-6 lg:mb-8 lg:flex">
        <ul className="grid flex-[3] grid-cols-[repeat(auto-fit,minmax(2.875rem,1fr))] pr-px pb-px">
          {parts.map((part) => (
            <li key={part.part} className="contents">
              <JumpCell progress={part} isCurrent={part === partOfStudy} onJump={() => jumpToPart(part)}>
                Part {part.part}
              </JumpCell>
            </li>
          ))}
          {hasStories && (
            <li className="contents">
              <JumpCell onJump={() => jumpTo(document.getElementById(storiesId))}>短文</JumpCell>
            </li>
          )}
        </ul>
        {studying && <CurrentPlace group={studying} onJump={() => jumpTo(map.current?.querySelector<HTMLElement>('[data-current]') ?? null)} />}
      </nav>
      {parts.map((part) => {
        const { groups: folded, isUnfolded } = foldOf(part)
        const isFinished = folded.length > 0 && part !== partOfStudy
        const shown = isUnfolded ? part.groups : part.groups.filter((group) => !folded.includes(group))
        return (
          <section key={part.part} className={isFinished && !isUnfolded ? 'mb-3' : 'mb-8'}>
            <PartTitle part={part} fold={isFinished ? { isUnfolded, onToggle: () => toggleFold(part) } : undefined} />
            {(shown.length > 0 || !isFinished) && (
              <ul className="grid grid-flow-row-dense grid-cols-[repeat(auto-fill,minmax(6.25rem,1fr))] pr-px pb-px">
                {folded.length > 0 && !isFinished && <FinishedRow count={folded.length} isUnfolded={isUnfolded} onToggle={() => toggleFold(part)} />}
                {shown.map((group) => {
                  const key = groupKey(group)
                  return <Tile key={key} group={group} isOpen={key === open} isCurrent={group === studying} isChosen={key === chosen} onToggle={(tile) => toggle(key, tile)} />
                })}
              </ul>
            )}
          </section>
        )
      })}
    </div>
  )
}

type PartTitleProps = { part: Part; fold?: { isUnfolded: boolean; onToggle: () => void } }

function PartTitle({ part, fold }: PartTitleProps) {
  return (
    <div className={cn('flex flex-wrap items-baseline gap-x-2', fold ? 'relative isolate min-h-12 items-center border bg-field px-2.5 hover:border-foreground' : 'mb-3', fold?.isUnfolded && '-mb-px')}>
      <h2 id={partId(part.part)} tabIndex={-1} className="shrink-0 scroll-mt-4 text-xl font-bold outline-none">
        Part {part.part}
      </h2>
      <span className="flex-1 whitespace-nowrap text-muted-foreground">{part.kind}</span>
      <ProgressFigure spoken={spokenProgress(part)} done={part.learnedCount} total={part.wordCount} />
      {fold && (
        <button
          type="button"
          aria-expanded={fold.isUnfolded}
          aria-label={`Part ${part.part} 的 ${part.groups.length} 類`}
          onClick={fold.onToggle}
          className="outline-none after:absolute after:inset-0 focus-visible:after:ring-[3px] focus-visible:after:ring-ring/50"
        >
          <ChevronDown aria-hidden className={cn('size-5', fold.isUnfolded && 'rotate-180')} />
        </button>
      )}
    </div>
  )
}

function FinishedRow({ count, isUnfolded, onToggle }: { count: number; isUnfolded: boolean; onToggle: () => void }) {
  return (
    <li className="col-span-full grid">
      <button type="button" aria-expanded={isUnfolded} onClick={onToggle} className={cn(tileCell, 'flex min-h-12 items-center gap-2 bg-field px-2 text-left hover:z-10 hover:border-foreground')}>
        <Check aria-hidden strokeWidth={3} className="size-4" />
        <span className="flex-1">學完的 {count} 類</span>
        <ChevronDown aria-hidden className={cn('size-5', isUnfolded && 'rotate-180')} />
      </button>
    </li>
  )
}

function Learned({ learnedCount, wordCount }: Progress) {
  return <span aria-hidden className="absolute inset-y-0 left-0 -z-10 bg-field" style={{ width: `${(100 * learnedCount) / Math.max(1, wordCount)}%` }} />
}

type JumpCellProps = { progress?: Progress; isCurrent?: boolean; onJump: () => void; children: ReactNode }

function JumpCell({ progress, isCurrent = false, onJump, children }: JumpCellProps) {
  return (
    <button
      type="button"
      className={cn(tileCell, 'flex min-h-12 flex-col items-center justify-center text-sm leading-tight', isCurrent && 'z-10 border-primary bg-primary font-bold text-primary-foreground')}
      onClick={onJump}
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
    <button type="button" onClick={onJump} className="flex min-h-12 w-full items-center gap-3 lg:w-auto lg:flex-[2] bg-primary px-3 py-2 text-left text-primary-foreground outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">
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
            tileCell,
            'flex min-h-13 scroll-mt-4 flex-col justify-between px-2 py-1 [:only-child>h3>&]:col-span-2 text-left leading-snug hover:z-10 hover:border-foreground',
            isCurrent && 'z-10 border-primary bg-primary text-primary-foreground',
            isOpen && openTile,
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
        <div id={panelId} className={cn(tilePanel, 'pt-1 pl-2')}>
          <SectionLinks sections={group.sections} isNested />
        </div>
      )}
    </li>
  )
}

import { useId, useRef, type CSSProperties, type ReactNode } from 'react'
import { flushSync } from 'react-dom'
import { BookOpen, Check, ChevronDown, CircleDashed, MapPin } from 'lucide-react'
import { useSearchParams } from 'react-router'
import { DoneMark } from '@/components/done-mark'
import { ProgressFigure } from '@/components/progress-figure'
import { useIsWide } from '@/lib/use-is-wide'
import { cn } from '@/lib/utils'
import { currentGroup, foldsOf, groupKey, groupParts, holds, spokenProgress, tileLabel, type Fold, type Group, type Part, type Progress } from './groups'
import { SectionLinks } from './section-links'
import { openTile, tileCell, tilePanel } from './tiles'
import { useHeldPlace } from './use-held-place'
import { useUnfolded } from './use-unfolded'

const allClosed = 'none'
const storiesId = 'stories'
const partId = (part: number) => `part-${part}`

const mostJumpsInNarrowRow = 3
const rowOfJumps = (count: number) => ({ '--in-row': count, '--in-narrow-row': Math.min(count, mostJumpsInNarrowRow) }) as CSSProperties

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
    const fold = parts.flatMap(shownFolds).find((fold) => holds(fold, key))
    if (fold) unfold(fold.name, true)
    openGroup(key === open ? allClosed : key)
  }

  function shownFolds(part: Part) {
    return isWide ? [] : foldsOf(part, studying)
  }

  function isUnfolded(fold: Fold) {
    return unfolded.includes(fold.name) || holds(fold, chosen)
  }

  function toggleFold(fold: Fold, row: HTMLElement) {
    const wasUnfolded = isUnfolded(fold)
    if (wasUnfolded && holds(fold, chosen)) {
      holdPlace(row)
      openGroup(null)
    }
    unfold(fold.name, !wasUnfolded)
  }

  function jumpToPart(part: Part) {
    const whole = shownFolds(part).find(({ kind }) => kind === 'part')
    if (whole) flushSync(() => unfold(whole.name, true))
    jumpTo(document.getElementById(partId(part.part)))
  }

  function tiles(groups: Group[]) {
    return groups.map((group) => {
      const key = groupKey(group)
      return <Tile key={key} group={group} isOpen={key === open} isCurrent={group === studying} isChosen={key === chosen} onToggle={(tile) => toggle(key, tile)} />
    })
  }

  function rowOf(fold?: Fold) {
    return fold && { fold, isUnfolded: isUnfolded(fold), onToggle: (row: HTMLElement) => toggleFold(fold, row) }
  }

  return (
    <div ref={map}>
      <nav aria-label="跳到" className="mb-6 lg:mb-8 lg:flex">
        <div className="@container flex-[3]">
          <ul style={rowOfJumps(parts.length + Number(hasStories))} className="grid h-full grid-cols-[repeat(var(--in-row),minmax(0,1fr))] pr-px pb-px @max-[17.25rem]:grid-cols-[repeat(var(--in-narrow-row),minmax(0,1fr))]">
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
        </div>
        {studying && <CurrentPlace group={studying} onJump={() => jumpTo(map.current?.querySelector<HTMLElement>('[data-current]') ?? null)} />}
      </nav>
      {parts.map((part) => {
        const folds = shownFolds(part)
        const whole = rowOf(folds.find(({ kind }) => kind === 'part'))
        const finished = rowOf(folds.find(({ kind }) => kind === 'finished'))
        const ahead = rowOf(folds.find(({ kind }) => kind === 'ahead'))
        const isHidden = (group: Group) => finished?.isUnfolded === false && finished.fold.groups.includes(group)
        const inSight = part.groups.filter((group) => !isHidden(group) && !ahead?.fold.groups.includes(group))
        return (
          <section key={part.part} className={whole?.isUnfolded === false ? 'mb-3 last:mb-8' : 'mb-8'}>
            {whole ? <PartRow part={part} {...whole} /> : <PartTitle part={part} />}
            {whole?.isUnfolded !== false && (
              <ul className="grid grid-flow-row-dense grid-cols-[repeat(auto-fill,minmax(6.25rem,1fr))] pr-px pb-px">
                {finished && <FoldRow {...finished} />}
                {tiles(inSight)}
                {ahead && <FoldRow {...ahead} />}
                {ahead?.isUnfolded && tiles(ahead.fold.groups)}
              </ul>
            )}
          </section>
        )
      })}
    </div>
  )
}

function PartHeading({ part: { part, kind } }: { part: Part }) {
  return (
    <>
      <h2 id={partId(part)} tabIndex={-1} className="shrink-0 scroll-mt-4 text-xl font-bold outline-none">
        Part {part}
      </h2>
      <span className="flex-1 whitespace-nowrap text-muted-foreground">{kind}</span>
    </>
  )
}

function PartTitle({ part }: { part: Part }) {
  return (
    <div className="mb-3 flex flex-wrap items-baseline gap-x-2">
      <PartHeading part={part} />
      <ProgressFigure spoken={spokenProgress(part)} done={part.learnedCount} total={part.wordCount} />
    </div>
  )
}

type FoldRowProps = { fold: Fold; isUnfolded: boolean; onToggle: (row: HTMLElement) => void }

function PartRow({ part, isUnfolded, onToggle }: FoldRowProps & { part: Part }) {
  return (
    <div className={cn('relative isolate flex min-h-12 flex-wrap items-center gap-x-2 border px-2.5 hover:border-foreground', isUnfolded && '-mb-px')}>
      <Learned {...part} />
      <PartHeading part={part} />
      <span className="flex items-center gap-2 text-muted-foreground">
        <Figure {...part} />
        {part.learnedCount >= part.wordCount && <DoneMark />}
      </span>
      <button
        type="button"
        aria-expanded={isUnfolded}
        aria-label={`Part ${part.part} 的 ${part.groups.length} 類`}
        onClick={(event) => onToggle(event.currentTarget)}
        className="outline-none after:absolute after:inset-0 focus-visible:after:ring-[3px] focus-visible:after:ring-ring/50"
      >
        <ChevronDown aria-hidden className={cn('size-5', isUnfolded && 'rotate-180')} />
      </button>
    </div>
  )
}

function FoldRow({ fold: { kind, groups }, isUnfolded, onToggle }: FoldRowProps) {
  const isFinished = kind === 'finished'
  return (
    <li className="col-span-full grid">
      <button
        type="button"
        aria-expanded={isUnfolded}
        onClick={(event) => onToggle(event.currentTarget)}
        className={cn(tileCell, 'flex min-h-12 items-center gap-2 px-2 text-left hover:z-10 hover:border-foreground', isFinished && 'bg-field')}
      >
        {isFinished ? <DoneMark /> : <CircleDashed aria-hidden className="size-5 shrink-0" />}
        <span className="flex-1">
          {isFinished ? '學完的' : '還沒開始的'} {groups.length} 類
        </span>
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

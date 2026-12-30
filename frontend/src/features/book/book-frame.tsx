import { useSearchParams } from 'react-router'
import { useIsWide } from '@/lib/use-is-wide'
import type { SectionProgress } from './api'
import { currentGroup, foldsOf, groupKey, groupParts, groupSections, holds, tileLabel, type Group, type Part } from './groups'
import { useUnfolded } from './use-unfolded'

const cell = '-mr-px -mb-px border'

function Cells({ count, className }: { count: number; className: string }) {
  return Array.from({ length: count }, (_, index) => <div key={index} className={`${cell} ${className}`} />)
}

export function ToolsFrame() {
  return (
    <div aria-hidden className="mb-6 grid grid-cols-2 pr-px pb-px sm:auto-cols-fr sm:grid-flow-col sm:grid-cols-none">
      <Cells count={3} className="min-h-16" />
    </div>
  )
}

const usualParts = 5

export function MapFrame({ sections = [] }: { sections?: SectionProgress[] }) {
  const [params] = useSearchParams()
  const { unfolded } = useUnfolded()
  const isWide = useIsWide()
  const groups = groupSections(sections)
  const parts = groupParts(groups)
  const current = currentGroup(groups)
  const studying = current && current.learnedCount < current.wordCount ? current : undefined
  const chosen = params.get('open')
  const open = chosen ?? (current && groupKey(current))
  const place = studying && tileLabel(studying.title)

  function isFolded(part: Part, kind: 'part' | 'finished' | 'ahead') {
    return foldsOf(part, studying).find((fold) => fold.kind === kind && !unfolded.includes(fold.name) && !holds(fold, chosen))
  }

  return (
    <div aria-hidden>
      <div className="mb-6 lg:mb-8 lg:flex">
        <div className="grid flex-[3] grid-cols-[repeat(auto-fit,minmax(2.875rem,1fr))] pr-px pb-px">
          <Cells count={(parts.length || usualParts) + 1} className="min-h-12" />
        </div>
        {(studying || !current) && (
          <div className="flex min-h-12 items-center bg-primary py-2 pr-20 pl-11 lg:flex-[2]">
            <span className="invisible">
              正在學 <b className="inline-block">{place?.name}</b> <span className="inline-block">{place?.kind}</span>
            </span>
          </div>
        )}
      </div>
      {parts.map((part) =>
        !isWide && isFolded(part, 'part') ? (
          <div key={part.part} data-part="folded" className="mb-3 flex min-h-12 items-center border px-2.5 text-xl font-bold last:mb-8">
            Part {part.part}
          </div>
        ) : (
          <div key={part.part} data-part="open" className="mb-8">
            <p className="mb-3 text-xl font-bold">Part {part.part}</p>
            <PartFrame groups={part.groups} finished={isWide ? undefined : isFolded(part, 'finished')?.groups} ahead={isWide ? undefined : isFolded(part, 'ahead')?.groups} open={open} />
          </div>
        ),
      )}
    </div>
  )
}

type PartFrameProps = { groups: Group[]; finished?: Group[]; ahead?: Group[]; open?: string }

function PartFrame({ groups, finished = [], ahead = [], open }: PartFrameProps) {
  const inSight = groups.filter((group) => !finished.includes(group) && !ahead.includes(group))
  return (
    <div className="grid grid-flow-row-dense grid-cols-[repeat(auto-fill,minmax(6.25rem,1fr))] pr-px pb-px">
      {finished.length > 0 && <Cells count={1} className="col-span-full min-h-12" />}
      {inSight.map((group) => (
        <TileFrame key={groupKey(group)} group={group} isOpen={groupKey(group) === open} />
      ))}
      {ahead.length > 0 && <Cells count={1} className="col-span-full min-h-12" />}
    </div>
  )
}

function TileFrame({ group: { title, sections }, isOpen }: { group: Group; isOpen: boolean }) {
  return (
    <>
      <div className={`${cell} flex min-h-13 flex-col px-2 py-1 leading-snug`}>
        <span className="invisible">{tileLabel(title).name}</span>
        <span className="invisible text-sm">0</span>
      </div>
      {isOpen && (
        <div className="col-span-full mt-px mb-4 border-t-2 border-b pt-1 lg:grid lg:grid-cols-2">
          {sections.map(({ id }) => (
            <div key={id} className="min-h-19 border-b last:border-b-0" />
          ))}
        </div>
      )}
    </>
  )
}

export function BookFrame({ sections }: { sections?: SectionProgress[] }) {
  return (
    <div className="flex flex-col lg:flex-col-reverse">
      <MapFrame sections={sections} />
      <ToolsFrame />
    </div>
  )
}

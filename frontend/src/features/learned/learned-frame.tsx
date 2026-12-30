import { challengesPlace, changeTile, groupHeading, repairTile, TileGrid, type RowWidths } from './practice-tiles'
import { keptTileCounts } from './kept-tiles'
import { recommendedPlace } from './recommended-practice'

export function LearnedFrame() {
  const { again, others } = keptTileCounts()
  return (
    <div aria-hidden className="lg:grid lg:grid-cols-5 lg:items-start lg:gap-x-10 xl:gap-x-14">
      <div className={`${recommendedPlace} lg:col-span-2`} />
      <FrameGroup title="再練一次" count={again} isApart tile={repairTile} className="lg:col-span-3" widths={[3, 2]} />
      <TileGrid count={2} widths={[2]} className={challengesPlace}>
        <EmptyTiles count={2} tile={challengeTile} />
      </TileGrid>
      <FrameGroup title="換個考法" count={others} tile={changeTile} className="lg:col-span-full" wideWidths={[5, 4, 3]} />
    </div>
  )
}

const challengeTile = '-mr-px -mb-px min-h-14 border'

type FrameGroupProps = RowWidths & { title: string; count: number; isApart?: boolean; tile: string; className: string }

function FrameGroup({ title, count, tile, className, ...grid }: FrameGroupProps) {
  if (count === 0) return null
  return (
    <div className={`mb-5 ${className}`}>
      <div className={groupHeading}>
        <p className="text-lg leading-snug font-bold">{title}</p>
      </div>
      <TileGrid count={count} {...grid}>
        <EmptyTiles count={count} tile={tile} />
      </TileGrid>
    </div>
  )
}

function EmptyTiles({ count, tile }: { count: number; tile: string }) {
  return Array.from({ length: count }, (_, index) => <li key={index} className={tile} />)
}

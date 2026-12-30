import { changeTile, groupHeading, repairTile, TileGrid, type RowWidths } from './practice-tiles'
import { keptTileCounts, type TileCounts } from './kept-tiles'
import { recommendedPlace } from './recommended-practice'

type FrameGroup = RowWidths & { title: string; kind: keyof TileCounts; isApart: boolean; tile: string; className: string }

const groups: FrameGroup[] = [
  { title: '再練一次', kind: 'again', isApart: true, tile: repairTile, className: 'lg:col-span-3', widths: [3, 2] },
  { title: '換個考法', kind: 'others', isApart: false, tile: changeTile, className: 'lg:col-span-full', wideWidths: [5, 4, 3] },
]

export function LearnedFrame() {
  const counts = keptTileCounts()
  const shown = groups.filter(({ kind }) => counts[kind] > 0)
  return (
    <div aria-hidden className="lg:grid lg:grid-cols-5 lg:items-start lg:gap-x-10 xl:gap-x-14">
      <div className={`${recommendedPlace} lg:col-span-2`} />
      {shown.map(({ title, kind, tile, className, ...grid }) => (
        <div key={title} className={`mb-5 ${className}`}>
          <div className={groupHeading}>
            <p className="text-lg leading-snug font-bold">{title}</p>
          </div>
          <TileGrid count={counts[kind]} {...grid}>
            {Array.from({ length: counts[kind] }, (_, index) => (
              <li key={index} className={tile} />
            ))}
          </TileGrid>
        </div>
      ))}
    </div>
  )
}

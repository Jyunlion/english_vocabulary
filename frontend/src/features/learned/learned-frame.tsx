import { changeTile, groupHeading, repairTile, TileGrid } from './practice-tiles'
import { recommendedPlace } from './recommended-practice'

const groups = [
  { title: '再練一次', count: 4, isApart: true, tile: repairTile, className: 'lg:col-span-3', widths: [3, 2] },
  { title: '換個考法', count: 10, isApart: false, tile: changeTile, className: 'lg:col-span-full', wideWidths: [5, 4, 3] },
]

export function LearnedFrame() {
  return (
    <div aria-hidden className="lg:grid lg:grid-cols-5 lg:items-start lg:gap-x-10 xl:gap-x-14">
      <div className={`${recommendedPlace} lg:col-span-2`} />
      {groups.map(({ title, tile, className, ...grid }) => (
        <div key={title} className={`mb-5 ${className}`}>
          <div className={groupHeading}>
            <p className="text-lg leading-snug font-bold">{title}</p>
          </div>
          <TileGrid {...grid}>
            {Array.from({ length: grid.count }, (_, index) => (
              <li key={index} className={tile} />
            ))}
          </TileGrid>
        </div>
      ))}
    </div>
  )
}

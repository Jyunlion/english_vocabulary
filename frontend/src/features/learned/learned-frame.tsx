import { recommendedPlace } from './recommended-practice'

const groups = [
  { title: '再練一次', count: 4, columns: 'lg:grid-cols-2', className: 'lg:col-span-3' },
  { title: '換個考法', count: 10, columns: 'lg:grid-cols-5', className: 'lg:col-span-full' },
]

export function LearnedFrame() {
  return (
    <div aria-hidden className="lg:grid lg:grid-cols-5 lg:items-start lg:gap-x-10 xl:gap-x-14">
      <div className={`${recommendedPlace} lg:col-span-2`} />
      {groups.map(({ title, count, columns, className }) => (
        <div key={title} className={`mb-5 ${className}`}>
          <p className="mb-2 text-lg leading-snug font-bold">{title}</p>
          <div className={`grid grid-cols-2 sm:grid-cols-4 pr-px pb-px ${columns}`}>
            {Array.from({ length: count }, (_, index) => (
              <div key={index} className="-mr-px -mb-px min-h-14 border" />
            ))}
          </div>
        </div>
      ))}
    </div>
  )
}

import { studyDay } from '@/lib/kept-today'
import { daysOf, monthOf, monthTitle, weekdays } from './months'

export function RecallFrame() {
  return (
    <div aria-hidden className="mb-8">
      <div className="h-18 lg:h-36" />
      <p className="mt-2 font-bold">最近 30 天複習時記得</p>
      <div className="mt-3 h-3 bg-field" />
      <div className="mt-1 h-[1.8125rem]" />
      <p className="mt-6 font-bold">放久了還記得</p>
      <div className="mt-3 h-14" />
    </div>
  )
}

export function CalendarFrame() {
  const month = monthOf(studyDay())
  const { blanks, dates } = daysOf(month)
  return (
    <div aria-hidden className="lg:col-start-2 lg:row-span-2 lg:row-start-1">
      <p className="flex h-11 items-center justify-center text-xl font-bold">{monthTitle(month)}</p>
      <div className="mt-3 grid grid-cols-7 text-center text-muted-foreground max-[22rem]:-mx-4">
        {weekdays.map((weekday) => (
          <span key={weekday}>{weekday}</span>
        ))}
      </div>
      <div className="mt-2 grid grid-cols-7 gap-1 max-[22rem]:-mx-4 max-[22rem]:gap-0">
        {dates.map((date, index) => (
          <span key={date} style={index === 0 ? { gridColumnStart: blanks + 1 } : undefined} className="flex h-11 items-center justify-center text-muted-foreground tabular-nums">
            {Number(date.slice(-2))}
          </span>
        ))}
      </div>
    </div>
  )
}

import { studyDay } from '@/lib/kept-today'
import { daysOf, monthOf, monthTitle, weekdays } from './months'

export function BookFrame() {
  return (
    <div aria-hidden className="mb-8">
      <div className="h-15 lg:h-24" />
      <p className="mt-2 mb-3 font-bold">整本書學過的單字</p>
      <div className="h-5 bg-field" />
      <div className="mt-2 h-6" />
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

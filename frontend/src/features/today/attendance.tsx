import type { Summary } from '@/lib/summary'
import { cn } from '@/lib/utils'

export function Attendance({ summary }: { summary: Summary }) {
  const days = lastTwoWeeks(summary.days)
  const activeCount = days.filter((day) => day.active).length
  const isStreakLonger = summary.streak >= Math.max(activeCount, 1)
  return (
    <section className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
      <h2 className="text-lg font-bold">{isStreakLonger ? `連續 ${summary.streak} 天` : activeCount > 0 ? `最近兩週來了 ${activeCount} 天` : '最近兩週'}</h2>
      {isStreakLonger && <p className="sr-only">最近兩週有 {activeCount} 天來學習</p>}
      <ol aria-hidden className="flex w-38 gap-1">
        {days.map((day) => (
          <li
            key={day.date}
            title={day.date}
            className={cn('h-6 flex-1 border', day.active ? 'border-foreground bg-foreground' : 'border-border')}
          />
        ))}
      </ol>
    </section>
  )
}

const twoWeeks = 14

function lastTwoWeeks(days: Summary['days']) {
  return (days.at(-1)?.active ? days : days.slice(0, -1)).slice(-twoWeeks)
}

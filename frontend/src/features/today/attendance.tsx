import { Link } from 'react-router'
import { Button } from '@/components/ui/button'
import { type Summary } from '@/lib/summary'
import { cn } from '@/lib/utils'

const weekdays = ['日', '一', '二', '三', '四', '五', '六']

export function Attendance({ summary }: { summary: Summary }) {
  const activeCount = summary.days.filter((day) => day.active).length
  return (
    <section className="@container">
      <h2 className="text-xl font-bold">{summary.streak > 0 ? `連續 ${summary.streak} 天` : '最近兩週'}</h2>
      <p className="sr-only">最近兩週有 {activeCount} 天來學習</p>
      <ol aria-hidden className="mt-3 grid grid-cols-14 gap-1 @max-[15.5rem]:grid-cols-7 @max-[15.5rem]:gap-y-3 sm:gap-1.5">
        {summary.days.map((day, index) => (
          <li key={day.date} title={day.date} className="text-center text-sm text-muted-foreground">
            <span
              className={cn(
                'mb-1 block h-9 border-2',
                day.active ? 'border-foreground bg-foreground' : 'border-border',
                index === summary.days.length - 1 && !day.active && 'border-foreground',
              )}
            />
            {weekdays[new Date(`${day.date}T00:00:00Z`).getUTCDay()]}
          </li>
        ))}
      </ol>
      {summary.activeDayCount > 0 && (
        <Button asChild variant="ghost" className="mt-1 -ml-4 h-11 text-base text-muted-foreground">
          <Link to="/calendar">看每個月的紀錄</Link>
        </Button>
      )}
    </section>
  )
}

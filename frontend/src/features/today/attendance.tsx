import { CalendarDays } from 'lucide-react'
import { Link } from 'react-router'
import { Button } from '@/components/ui/button'
import { type Summary } from '@/lib/summary'
import { cn } from '@/lib/utils'
import { ReminderLink } from './daily-reminder'

const weekdays = ['日', '一', '二', '三', '四', '五', '六']

export function Attendance({ summary }: { summary: Summary }) {
  const activeCount = summary.days.filter((day) => day.active).length
  const isStreakLonger = summary.streak >= Math.max(activeCount, 1)
  return (
    <section className="@container">
      <h2 className="text-xl font-bold">{isStreakLonger ? `連續 ${summary.streak} 天` : activeCount > 0 ? `最近兩週來了 ${activeCount} 天` : '最近兩週'}</h2>
      {isStreakLonger && <p className="sr-only">最近兩週有 {activeCount} 天來學習</p>}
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
        <div className="mt-1 -ml-4 flex flex-wrap">
          <Button asChild variant="ghost" className="h-11 text-base text-muted-foreground">
            <Link to="/calendar">
              <CalendarDays aria-hidden className="size-5" />
              看每個月的紀錄
            </Link>
          </Button>
          <ReminderLink />
        </div>
      )}
    </section>
  )
}

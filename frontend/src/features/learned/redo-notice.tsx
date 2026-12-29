import { CalendarClock } from 'lucide-react'
import { IconLine } from '@/components/icon-line'
import { daysBeforeRedoing } from '@/features/book/stories'

export function RedoNotice() {
  return (
    <IconLine Icon={CalendarClock} className="mt-5">
      答錯的，{daysBeforeRedoing} 天後再做一次
    </IconLine>
  )
}

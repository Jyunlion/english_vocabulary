import { CalendarCheck, CalendarPlus } from 'lucide-react'
import { IconLine } from '@/components/icon-line'
import { Button } from '@/components/ui/button'
import { useReviewTomorrow } from './api'

type Props = { wordIds: number[]; isScheduled: boolean; onScheduled: () => void }

export function MissedTomorrow({ wordIds, isScheduled, onScheduled }: Props) {
  const review = useReviewTomorrow(onScheduled)
  return (
    <div className="mt-3">
      {!isScheduled && (
        <Button variant="outline" className="h-auto min-h-11 max-w-full text-base whitespace-normal" disabled={review.isPending} onClick={() => review.mutate(wordIds)}>
          <CalendarPlus aria-hidden className="size-5" />
          明天複習填錯的 {wordIds.length} 個
        </Button>
      )}
      <div role="status" className="empty:hidden">
        {isScheduled && <IconLine Icon={CalendarCheck}>明天會先複習這幾個</IconLine>}
      </div>
      {review.error && (
        <p role="alert" className="mt-3 text-destructive">
          {review.error.message}
        </p>
      )}
    </div>
  )
}

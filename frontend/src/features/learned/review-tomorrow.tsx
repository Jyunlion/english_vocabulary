import { CalendarCheck, CalendarPlus } from 'lucide-react'
import { IconLine } from '@/components/icon-line'
import { Button } from '@/components/ui/button'
import { useReviewTomorrow } from './api'

type Props = { wordIds: number[]; isOffered: boolean; isScheduled: boolean; onScheduled: () => void }

export function ReviewTomorrow({ wordIds, isOffered, isScheduled, onScheduled }: Props) {
  const review = useReviewTomorrow(onScheduled)
  const isAsked = isScheduled || review.isSuccess
  if (wordIds.length === 0 || (!isAsked && !isOffered)) return null
  return (
    <div className="mt-4">
      <div role="status" className="empty:hidden">
        {isAsked && <IconLine Icon={CalendarCheck}>明天會先複習這幾個</IconLine>}
      </div>
      {!isAsked && (
        <Button variant="outline" className="h-11 text-base" disabled={review.isPending} onClick={() => review.mutate(wordIds)}>
          <CalendarPlus aria-hidden className="size-5" />
          明天複習這 {wordIds.length} 個
        </Button>
      )}
      {review.error && (
        <p role="alert" className="mt-3 text-destructive">
          {review.error.message}
        </p>
      )}
    </div>
  )
}

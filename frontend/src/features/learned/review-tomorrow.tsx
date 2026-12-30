import { CalendarCheck, CalendarPlus } from 'lucide-react'
import { IconLine } from '@/components/icon-line'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { useReviewTomorrow } from './api'
import { askedTomorrow } from './asked-tomorrow'

type Props = { wordIds: number[]; firstTomorrow?: number[]; which?: string; isOffered?: boolean; isScheduled: boolean; onScheduled: () => void; className?: string }

export function ReviewTomorrow({ wordIds, firstTomorrow = [], which = '這', isOffered = true, isScheduled, onScheduled, className }: Props) {
  const review = useReviewTomorrow(onScheduled)
  const isAsked = isScheduled || review.isSuccess
  const settled = [...askedTomorrow(), ...firstTomorrow]
  const left = isAsked ? [] : wordIds.filter((id) => !settled.includes(id))
  const settledCount = wordIds.length - left.length
  if (wordIds.length === 0 || (!isAsked && !isOffered)) return null
  return (
    <div className={cn('mt-4', className)}>
      <div role="status" className="empty:hidden">
        {settledCount > 0 && <IconLine Icon={CalendarCheck}>{left.length === 0 ? '明天會先複習這幾個' : `${settledCount} 個已經排在明天`}</IconLine>}
      </div>
      {left.length > 0 && (
        <Button variant="outline" className={cn('h-auto min-h-11 max-w-full text-base whitespace-normal', settledCount > 0 && 'mt-3')} disabled={review.isPending} onClick={() => review.mutate(left)}>
          <CalendarPlus aria-hidden className="size-5" />
          明天複習{settledCount > 0 ? '其他' : which} {left.length} 個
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

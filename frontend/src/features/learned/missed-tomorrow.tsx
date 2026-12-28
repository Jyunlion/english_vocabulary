import { Button } from '@/components/ui/button'
import { useReviewTomorrow } from './api'

type Props = { wordIds: number[]; isScheduled: boolean; onScheduled: () => void }

export function MissedTomorrow({ wordIds, isScheduled, onScheduled }: Props) {
  const review = useReviewTomorrow(onScheduled)
  return (
    <>
      {!isScheduled && (
        <Button variant="outline" className="h-auto min-h-14 max-w-full px-8 py-3 text-lg whitespace-normal" disabled={review.isPending} onClick={() => review.mutate(wordIds)}>
          明天複習填錯的 {wordIds.length} 個
        </Button>
      )}
      <p role="status" className="w-full empty:hidden">
        {isScheduled && '好，明天會先複習這幾個。'}
      </p>
      {review.error && (
        <p role="alert" className="w-full text-destructive">
          {review.error.message}
        </p>
      )}
    </>
  )
}

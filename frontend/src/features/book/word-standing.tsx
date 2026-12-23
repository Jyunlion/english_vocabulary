import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Button } from '@/components/ui/button'
import { api } from '@/lib/api'
import { savedFirst } from '@/lib/outbox'
import { createUUID } from '@/lib/uuid'
import type { StudiedWord } from './api'
import { nextReviewText } from './standing'

const changedQueries = ['sections', 'summary', 'learned', 'affixes']

export function WordStanding({ word }: { word: StudiedWord }) {
  const queryClient = useQueryClient()
  const isNew = word.status === 'new'
  const change = useMutation({
    mutationFn: () =>
      savedFirst(() =>
        isNew ? api(`/words/${word.id}/known/${createUUID()}`, 'PUT') : api('/reviews/tomorrow', 'POST', { wordIds: [word.id] }),
      ),
    onSuccess: () => Promise.all(changedQueries.map((key) => queryClient.invalidateQueries({ queryKey: [key] }))),
  })
  const canChange = isNew || (word.dueInDays ?? 0) > 1
  return (
    <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
      <p role="status">{isNew ? '這個單字還沒輪到。' : nextReviewText(word)}</p>
      {canChange && (
        <Button variant="outline" className="h-auto min-h-12 max-w-full px-5 py-2 text-base whitespace-normal" disabled={change.isPending} onClick={() => change.mutate()}>
          {isNew ? '早就會了，不用學' : '其實不會，明天考我'}
        </Button>
      )}
      {change.error && (
        <p role="alert" className="w-full text-destructive">
          {change.error.message}
        </p>
      )}
    </div>
  )
}

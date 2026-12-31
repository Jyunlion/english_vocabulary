import { useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Button } from '@/components/ui/button'
import { dropFromTomorrow } from '@/features/study/kept-session'
import { api } from '@/lib/api'
import { savedFirst } from '@/lib/outbox'
import { createUUID } from '@/lib/uuid'
import { postponementPath, type StudiedWord } from './api'
import { nextReviewText, standingLabel } from './standing'

const changedQueries = ['sections', 'summary', 'learned', 'affixes']

type Choice = { label: string; save: (wordId: number) => Promise<unknown> }

const learnToday: Choice = { label: '今天就學', save: (wordId) => api(`/words/${wordId}/card`, 'PUT') }
const alreadyKnown: Choice = { label: '早就會了，約半個月後確認', save: (wordId) => api(`/words/${wordId}/known/${createUUID()}`, 'PUT') }
const postpone: Choice = { label: '放到最後再學', save: (wordId) => api(postponementPath(wordId), 'PUT') }
const stopPostponing: Choice = { label: '照原來的順序學', save: (wordId) => api(postponementPath(wordId), 'DELETE') }
const askTomorrow: Choice = { label: '好，明天考我', save: (wordId) => api('/reviews/tomorrow', 'POST', { wordIds: [wordId] }) }

export function WordStanding({ word }: { word: StudiedWord }) {
  const queryClient = useQueryClient()
  const isNew = word.status === 'new'
  const [isUnsure, setIsUnsure] = useState(false)
  const change = useMutation({
    mutationFn: (choice: Choice) => savedFirst(() => choice.save(word.id)),
    onSettled: () => setIsUnsure(false),
    onSuccess: (_, choice) => {
      if (choice === alreadyKnown) dropFromTomorrow(word.headword)
      return Promise.all(changedQueries.map((key) => queryClient.invalidateQueries({ queryKey: [key] })))
    },
  })
  const isAwaited = isNew && word.dueInDays === null
  const canAskTomorrow = !isNew && (word.dueInDays ?? 0) > 1
  const isLearnedElsewhere = isAwaited && Boolean(word.learnedElsewhere)
  const choices = isLearnedElsewhere ? (word.postponed ? [stopPostponing] : []) : isNew ? [...(isAwaited ? [learnToday] : []), alreadyKnown, ...(isAwaited ? [word.postponed ? stopPostponing : postpone] : [])] : canAskTomorrow && isUnsure ? [askTomorrow] : []
  return (
    <div className="flex flex-wrap items-center gap-2">
      <p role="status" className="mr-2">{isLearnedElsewhere ? standingLabel(word) : isAwaited ? word.postponed ? '放到最後' : '還沒輪到' : canAskTomorrow && isUnsure ? '要重新記這個單字嗎？明天考你，之後也會比較常問。' : nextReviewText(word)}</p>
      {choices.map((choice) => (
        <Button key={choice.label} variant="outline" className="h-auto min-h-11 max-w-full px-3 py-2 text-base whitespace-normal" disabled={change.isPending} onClick={() => change.mutate(choice)}>
          {choice.label}
        </Button>
      ))}
      {canAskTomorrow && (
        <Button variant="outline" className="h-auto min-h-11 max-w-full px-3 py-2 text-base whitespace-normal" disabled={change.isPending} onClick={() => setIsUnsure(!isUnsure)}>
          {isUnsure ? '不用，照原來的' : '其實不會，明天考我'}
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

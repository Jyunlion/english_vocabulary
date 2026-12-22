import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Button } from '@/components/ui/button'
import { api } from '@/lib/api'
import type { Summary } from '@/lib/summary'

const extraWordsStep = 5

type Props = { summary: Summary; onAdded: () => void }

export function ExtraWordsButton({ summary, onAdded }: Props) {
  const queryClient = useQueryClient()
  const add = useMutation({
    mutationFn: () => api('/extra-words', 'POST'),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['summary'] })
      onAdded()
    },
  })
  return (
    <div>
      <Button variant="outline" className="h-auto min-h-14 px-6 py-3 text-lg whitespace-normal sm:px-8" disabled={add.isPending} onClick={() => add.mutate()}>
        再學 {Math.min(extraWordsStep, summary.notIntroduced)} 個新單字
      </Button>
      {add.error && (
        <p role="alert" className="mt-3 text-destructive">
          {add.error.message}
        </p>
      )}
    </div>
  )
}

import { useMutation, useQueryClient } from '@tanstack/react-query'
import { X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { api } from '@/lib/api'
import type { Summary } from '@/lib/summary'

const extraWordsStep = 5
const mostExtraWords = 30

type Props = { summary: Summary; onAdded: () => void }

export function ExtraWordsButton({ summary, onAdded }: Props) {
  const queryClient = useQueryClient()
  const add = useMutation({
    mutationFn: (count: number) => api('/extra-words', 'POST', { count }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['summary'] })
      onAdded()
    },
  })
  const left = summary.notIntroduced
  const look = { variant: 'outline', className: 'h-auto min-h-12 flex-1 px-3 py-2 text-base whitespace-normal', disabled: add.isPending } as const
  return (
    <div className="flex-1 basis-36">
      <div className="flex flex-wrap gap-3">
        <Button {...look} onClick={() => add.mutate(Math.min(extraWordsStep, left))}>
          再學 {Math.min(extraWordsStep, left)} 個新單字
        </Button>
        {left > extraWordsStep && left <= mostExtraWords && (
          <Button {...look} onClick={() => add.mutate(left)}>
            把剩下的 {left} 個學完
          </Button>
        )}
      </div>
      {add.error && (
        <p role="alert" className="mt-3 text-destructive">
          {add.error.message}
        </p>
      )}
    </div>
  )
}

export function DropExtraWordsButton() {
  const queryClient = useQueryClient()
  const drop = useMutation({
    mutationFn: () => api('/extra-words', 'DELETE'),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['summary'] }),
  })
  return (
    <div>
      <Button variant="ghost" className="-ml-3 h-11 text-base" disabled={drop.isPending} onClick={() => drop.mutate()}>
        <X aria-hidden className="size-5" />
        今天不加了
      </Button>
      {drop.error && (
        <p role="alert" className="mt-2 text-destructive">
          {drop.error.message}
        </p>
      )}
    </div>
  )
}

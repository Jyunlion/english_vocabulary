import { useMutation, useQueryClient } from '@tanstack/react-query'
import { api } from '@/lib/api'

type Change = { otherId: number; method: 'PUT' | 'DELETE' }

export function usePairing(wordId: number) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ otherId, method }: Change) => api(`/words/${wordId}/pairs/${otherId}`, method),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['learned'] })
      return queryClient.invalidateQueries({ queryKey: ['families'] })
    },
  })
}

import { useQuery } from '@tanstack/react-query'
import type { useSummary } from '@/lib/summary'
import { keepTomorrow } from './kept-session'

export function useKeptTomorrow({ isSuccess, data, dataUpdatedAt }: ReturnType<typeof useSummary>) {
  useQuery({
    queryKey: ['tomorrow-round', dataUpdatedAt],
    queryFn: keepTomorrow,
    enabled: isSuccess && data.wordCount > 0,
    staleTime: Infinity,
    retry: false,
  })
}

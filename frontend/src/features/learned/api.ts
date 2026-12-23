import { useQuery } from '@tanstack/react-query'
import type { StudiedWord } from '@/features/book/api'
import { api } from '@/lib/api'
import { withCopy } from '@/lib/copies'
import { savedFirst } from '@/lib/outbox'
import { derivativesOf } from './derivatives'

export type ForgottenWord = StudiedWord & { times: number }
export type LookalikeWord = StudiedWord & { looksLike: string }
export type Learned = {
  today: string
  days: { date: string; words: StudiedWord[] }[]
  oftenForgotten: ForgottenWord[]
  lookalikes: LookalikeWord[]
  forgottenLately: ForgottenWord[]
  sectionsLately: { id: number; affix: string; count: number }[]
  recall: { reviewed: number; remembered: number }
  recallBefore: { reviewed: number; remembered: number }
  firmCount: number
  upcoming: { date: string; count: number }[]
}

export function chosenWords({ days, oftenForgotten, forgottenLately, lookalikes }: Learned, chosen: string): StudiedWord[] {
  if (chosen === 'forgotten') return oftenForgotten
  if (chosen === 'week') return forgottenLately
  if (chosen === 'lookalikes') return lookalikes
  if (chosen === 'derivatives') return recentDerivatives({ days })
  if (chosen === 'recent') return days.flatMap(({ words }) => words)
  return days.find(({ date }) => date === chosen)?.words ?? []
}

export function recentDerivatives({ days }: Pick<Learned, 'days'>) {
  return derivativesOf(days.flatMap(({ words }) => words))
}

export function useLearned() {
  return useQuery({
    queryKey: ['learned'],
    queryFn: () => withCopy<Learned>('/learned', { load: () => savedFirst(() => api<Learned>('/learned')) }),
    networkMode: 'always',
  })
}

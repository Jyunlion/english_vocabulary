import { useQuery } from '@tanstack/react-query'
import type { StudiedWord } from '@/features/book/api'
import { api } from '@/lib/api'
import { savedFirst } from '@/lib/outbox'

export type ForgottenWord = StudiedWord & { times: number }
export type LookalikeWord = StudiedWord & { looksLike: string }
export type Learned = {
  today: string
  days: { date: string; words: StudiedWord[] }[]
  oftenForgotten: ForgottenWord[]
  lookalikes: LookalikeWord[]
  recall: { reviewed: number; remembered: number }
  recallBefore: { reviewed: number; remembered: number }
  firmCount: number
  upcoming: { date: string; count: number }[]
}

export function chosenWords({ days, oftenForgotten, lookalikes }: Learned, chosen: string): StudiedWord[] {
  if (chosen === 'forgotten') return oftenForgotten
  if (chosen === 'lookalikes') return lookalikes
  if (chosen === 'recent') return days.flatMap(({ words }) => words)
  return days.find(({ date }) => date === chosen)?.words ?? []
}

export function useLearned() {
  return useQuery({ queryKey: ['learned'], queryFn: () => savedFirst(() => api<Learned>('/learned')) })
}

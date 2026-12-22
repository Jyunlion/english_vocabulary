import { useQuery } from '@tanstack/react-query'
import type { StudiedWord } from '@/features/book/api'
import { api } from '@/lib/api'
import { savedFirst } from '@/lib/outbox'

export type ForgottenWord = StudiedWord & { times: number }
export type Learned = { today: string; days: { date: string; words: StudiedWord[] }[]; oftenForgotten: ForgottenWord[] }

export function useLearned() {
  return useQuery({ queryKey: ['learned'], queryFn: () => savedFirst(() => api<Learned>('/learned')) })
}

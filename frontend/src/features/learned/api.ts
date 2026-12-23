import { useQuery } from '@tanstack/react-query'
import type { StudiedWord } from '@/features/book/api'
import { api } from '@/lib/api'
import { withCopy } from '@/lib/copies'
import { isWaiting, savedFirst } from '@/lib/outbox'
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
  if (chosen === 'recent') return days.flatMap(({ words }) => words)
  return days.find(({ date }) => date === chosen)?.words ?? []
}

type WaitingDerivatives = {
  size: { headwords: number; derivatives: number; synonyms: number }
  remembered: number
  waiting: number
  terms: string[]
  words: StudiedWord[]
}

export function derivativePath(term: string) {
  return `/derivatives/${encodeURIComponent(term)}`
}

export function useDerivatives(enabled = true) {
  return useQuery({
    queryKey: ['derivatives'],
    queryFn: async () => {
      const { terms, words, ...counts } = await withCopy<WaitingDerivatives>('/derivatives', { load: () => savedFirst(() => api<WaitingDerivatives>('/derivatives')) })
      const derivatives = derivativesOf(words).filter(({ headword }) => terms.includes(headword) && !isWaiting(derivativePath(headword)))
      return { ...counts, derivatives }
    },
    enabled,
    networkMode: 'always',
  })
}

export function useLearned() {
  return useQuery({
    queryKey: ['learned'],
    queryFn: () => withCopy<Learned>('/learned', { load: () => savedFirst(() => api<Learned>('/learned')) }),
    networkMode: 'always',
  })
}

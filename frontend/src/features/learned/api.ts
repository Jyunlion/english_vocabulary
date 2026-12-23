import { useQuery } from '@tanstack/react-query'
import type { StudiedWord } from '@/features/book/api'
import { api } from '@/lib/api'
import { withCopy } from '@/lib/copies'
import { isWaiting, savedFirst } from '@/lib/outbox'
import { relatedTermsOf } from './related-terms'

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

type WaitingTerms = {
  size: { headwords: number; derivatives: number; synonyms: number }
  remembered: number
  waiting: number
  terms: string[]
  words: StudiedWord[]
}

export function relatedTermPath(term: string) {
  return `/related-terms/${encodeURIComponent(term)}`
}

export function useRelatedTerms(enabled = true) {
  return useQuery({
    queryKey: ['related-terms'],
    queryFn: async () => {
      const { terms, words, ...counts } = await withCopy<WaitingTerms>('/related-terms', { load: () => savedFirst(() => api<WaitingTerms>('/related-terms')) })
      const related = relatedTermsOf(words).filter(({ headword }) => terms.includes(headword) && !isWaiting(relatedTermPath(headword)))
      return { ...counts, related }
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

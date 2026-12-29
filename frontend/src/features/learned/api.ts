import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { StudiedWord } from '@/features/book/api'
import { api } from '@/lib/api'
import { shortMeaning, type Option } from '@/lib/book'
import { withCopy } from '@/lib/copies'
import { isWaiting, savedFirst } from '@/lib/outbox'
import type { FirstWeek } from '@/lib/summary'
import { relatedTermsOf } from './related-terms'

export const firmKey = 'firm'

export type ForgottenWord = StudiedWord & { times: number }
type LookalikeWord = StudiedWord & { looksLike: string }
export type Learned = {
  today: string
  days: { date: string; words: StudiedWord[] }[]
  oftenForgotten: ForgottenWord[]
  lookalikes: LookalikeWord[]
  nearSynonyms?: StudiedWord[]
  patterns?: StudiedWord[]
  collocations?: StudiedWord[]
  wordForms?: StudiedWord[]
  firmWords?: StudiedWord[]
  forgottenLately: ForgottenWord[]
  forgottenLatelyCount?: number
  sectionsLately: { id: number; affix: string; count: number }[]
  recall: { reviewed: number; remembered: number }
  recallBefore: { reviewed: number; remembered: number }
  longRecall?: { words: number; longest: string; longestDays: number }
  firmCount: number
  firstWeek?: FirstWeek
  upcoming: { date: string; count: number }[]
}

export function forgottenLatelyTotal({ forgottenLately = [], forgottenLatelyCount = 0 }: Pick<Learned, 'forgottenLately' | 'forgottenLatelyCount'>) {
  return Math.max(forgottenLatelyCount, forgottenLately.length)
}

export function practiceForgottenLately(learned: Pick<Learned, 'forgottenLately' | 'forgottenLatelyCount'>) {
  const { length } = learned.forgottenLately
  return forgottenLatelyTotal(learned) > length ? `練習最常忘的 ${length} 個` : `練習這 ${length} 個`
}

export function chosenWords({ days, oftenForgotten, forgottenLately, lookalikes, nearSynonyms, patterns, collocations, wordForms, firmWords }: Learned, chosen: string): StudiedWord[] {
  if (chosen === 'forgotten') return oftenForgotten
  if (chosen === 'week') return forgottenLately
  if (chosen === 'lookalikes') return lookalikes
  if (chosen === 'near-synonyms') return nearSynonyms ?? []
  if (chosen === 'patterns') return patterns ?? []
  if (chosen === 'collocations') return collocations ?? []
  if (chosen === 'word-forms') return wordForms ?? []
  if (chosen === firmKey) return firmWords ?? []
  if (chosen === 'recent') return days.flatMap(({ words }) => words)
  return days.find(({ date }) => date === chosen)?.words ?? []
}

export function allLearned({ days, oftenForgotten, forgottenLately, lookalikes }: Learned): StudiedWord[] {
  return [...days.flatMap(({ words }) => words), ...(oftenForgotten ?? []), ...(forgottenLately ?? []), ...(lookalikes ?? [])]
}

export type TermCounts = {
  size: { headwords: number; derivatives: number; synonyms: number }
  remembered: number
}
type WaitingTerms = TermCounts & {
  waiting: number
  terms: string[]
  words: StudiedWord[]
  choices?: Record<string, Option[]>
  nextChoices?: Record<string, Option[]>
}

export function relatedTermPath(term: string) {
  return `/related-terms/${encodeURIComponent(term)}`
}

function withOptions(word: StudiedWord, wrong: Option[] | undefined, nextWrong: Option[] | undefined): StudiedWord {
  if (!wrong) return word
  return { ...word, options: optionsAmong(word, wrong), nextOptions: nextWrong && optionsAmong(word, nextWrong) }
}

function optionsAmong({ headword, senses }: StudiedWord, wrong: Option[]) {
  const explained = [{ term: headword, senses }, ...wrong.map(({ term, meaning }) => ({ term, senses: [{ meaning }] }))]
  return explained.map(({ term, senses }) => ({ term, meaning: shortMeaning(senses) }))
}

export function useRelatedTerms(enabled = true) {
  return useQuery({
    queryKey: ['related-terms'],
    queryFn: async () => {
      const { terms, words, choices = {}, nextChoices = {}, ...counts } = await withCopy<WaitingTerms>('/related-terms', { load: () => savedFirst(() => api<WaitingTerms>('/related-terms')) })
      const related = relatedTermsOf(words).filter(({ headword }) => terms.includes(headword) && !isWaiting(relatedTermPath(headword))).map((term) => withOptions(term, choices[term.headword], nextChoices[term.headword]))
      return { ...counts, related }
    },
    enabled,
    networkMode: 'always',
  })
}

export function useReviewTomorrow(onScheduled: () => void) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (wordIds: number[]) => api('/reviews/tomorrow', 'POST', { wordIds }),
    onSuccess: () => {
      onScheduled()
      void queryClient.invalidateQueries({ queryKey: ['summary'] })
      void queryClient.invalidateQueries({ queryKey: ['sections'] })
    },
  })
}

export function useLearned() {
  return useQuery({
    queryKey: ['learned'],
    queryFn: () => withCopy<Learned>('/learned', { load: () => savedFirst(() => api<Learned>('/learned')) }),
    networkMode: 'always',
  })
}

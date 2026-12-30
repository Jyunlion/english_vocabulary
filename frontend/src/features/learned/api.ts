import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { StudiedWord } from '@/features/book/api'
import { api } from '@/lib/api'
import { shortMeaning, type Option } from '@/lib/book'
import { withCopy } from '@/lib/copies'
import { copyFirst } from '@/lib/copy-first'
import { isWaiting, savedFirst } from '@/lib/outbox'
import type { FirstWeek } from '@/lib/summary'
import { rememberAskedTomorrow } from './asked-tomorrow'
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
  sectionsLately: { id: number; affix: string; count: number }[]
  recall: { reviewed: number; remembered: number }
  recallBefore: { reviewed: number; remembered: number }
  longRecall?: { words: number; longest: string; longestDays: number }
  firmCount: number
  firstWeek?: FirstWeek
  upcoming: { date: string; count: number }[]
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

function relatedTermsIn({ terms, words, choices = {}, nextChoices = {}, ...counts }: WaitingTerms) {
  const related = relatedTermsOf(words).filter(({ headword }) => terms.includes(headword) && !isWaiting(relatedTermPath(headword))).map((term) => withOptions(term, choices[term.headword], nextChoices[term.headword]))
  return { ...counts, related }
}

export const relatedTermsFirst = copyFirst(['related-terms'], '/related-terms', relatedTermsIn)

export function useRelatedTerms(enabled = true) {
  return useQuery({
    queryKey: ['related-terms'],
    queryFn: async () => relatedTermsIn(await withCopy<WaitingTerms>('/related-terms', { load: () => savedFirst(() => api<WaitingTerms>('/related-terms')) })),
    enabled,
    networkMode: 'always',
  })
}

export function useReviewTomorrow(onScheduled: () => void) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (wordIds: number[]) => api('/reviews/tomorrow', 'POST', { wordIds }),
    onSuccess: (_, wordIds) => {
      rememberAskedTomorrow(wordIds)
      onScheduled()
      void queryClient.invalidateQueries({ queryKey: ['summary'] })
      void queryClient.invalidateQueries({ queryKey: ['sections'] })
    },
  })
}

export const learnedFirst = copyFirst(['learned'], '/learned', (learned: Learned) => learned, { onlyToday: true })

export function useLearned() {
  return useQuery({
    queryKey: ['learned'],
    queryFn: () => withCopy<Learned>('/learned', { load: () => savedFirst(() => api<Learned>('/learned')) }),
    networkMode: 'always',
  })
}

export type StudiedDay = { date: string; learned: number; known?: number; reviewed: number; practiced?: number; read?: number }
export type History = { today: string; days: StudiedDay[] }

export const historyFirst = copyFirst(['learned', 'history'], '/history', (history: History) => history, { onlyToday: true })

export function useHistory() {
  return useQuery({
    queryKey: ['learned', 'history'],
    queryFn: () => withCopy<History>('/history', { load: () => savedFirst(() => api<History>('/history')) }),
    networkMode: 'always',
  })
}

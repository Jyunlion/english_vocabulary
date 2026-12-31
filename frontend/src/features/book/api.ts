import { useCallback } from 'react'
import { queryOptions, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query'
import { api, ApiError } from '@/lib/api'
import { withCopy, withFallback } from '@/lib/copies'
import { copyFirst } from '@/lib/copy-first'
import { isWaiting, savedFirst, saveLater, waitingBody, waitingMethod } from '@/lib/outbox'
import { isDeletionWaiting, useDeletedArticles } from './article-deletion'
import { offlineReading, offlineReadingWords, offlineSearch, offlineSection } from './offline-copy'
import { withShownParagraphs } from './shown-paragraphs'
import type { AffixDetail, Related, Section, Word } from '@/lib/book'

export type SectionProgress = Section & { wordCount: number; learnedCount: number; firmCount: number; laterCount?: number }
type WordStatus = 'new' | 'learning' | 'firm'
export type StudiedWord = Word & { status: WordStatus; known: boolean; dueInDays: number | null; firstTomorrow?: boolean; postponed?: boolean; learnedElsewhere?: boolean }

export const postponementPath = (wordId: number) => `/words/${wordId}/postponement`
export type ReadingWord = StudiedWord & { forgottenLately?: boolean }
export type SectionDetail = Section & { words: StudiedWord[] }
export type SearchResult = StudiedWord & { affix: string; part?: number; via: Related | null }
export type StoryPassage = { readingId: number; text: string; translation: string }
export type SearchResults = { words: SearchResult[]; similar: boolean; passages?: StoryPassage[] }
export type ReadingTitle = { id: number; title: string; translation: string; page: number; extra: boolean; own: boolean; finished: boolean; gapCount?: number; questionCount?: number; gapsRight?: number | null; questionsRight?: number | null; gapsMissed?: number; questionsMissed?: number; missedOn?: string | null; forgottenCount?: number; wordsLeft?: number; wordCount?: number; opening?: string; finishedAt?: string | null; readSeconds?: number | null; liked?: boolean }
export type Paragraph = { text: string; translation: string; focus: string[] | null; senses?: Record<string, string> }
export type Question = { question: string; answer: string; distractors: string[]; paragraph: number; explanation: string }
export type Gap = { paragraph: number; answer: string; distractors: string[]; explanation: string }
export type Slip = { paragraph: number; start: number; end: number; word: string; used: string; instead: string }
export type Reading = ReadingTitle & { paragraphs: Paragraph[]; questions?: Question[]; gaps?: Gap[]; slips?: Slip[] }
export type GuideTitle = { id: number; title: string }
export type Guide = GuideTitle & { summary: string[]; pages: { number: number; width: number; height: number }[] }
export type ListedAffix = AffixDetail & {
  affix: string
  sectionId: number | null
  learned: boolean
  timesForgotten: number
  isWaiting?: boolean
}

const shortlyKeptMs = 5 * 60_000

export function searchQuery(text: string) {
  return queryOptions({
    queryKey: ['sections', 'search', text],
    queryFn: () => withFallback(api<SearchResults>(`/words?q=${encodeURIComponent(text)}`), () => offlineSearch(text)),
    gcTime: shortlyKeptMs,
    networkMode: 'always',
  })
}

const wordsIn = ({ words }: { words: SearchResult[] }) => words

export const postponedFirst = copyFirst(['sections', 'postponed'], '/postponed-words', wordsIn)

export function usePostponedWords() {
  return useQuery({
    queryKey: ['sections', 'postponed'],
    queryFn: async () => wordsIn(await withCopy<{ words: SearchResult[] }>('/postponed-words', { load: () => savedFirst(() => api<{ words: SearchResult[] }>('/postponed-words')) })),
    networkMode: 'always',
  })
}

export function lookupText(focus: string) {
  return focus.toLowerCase()
}

const sectionsIn = ({ sections }: { sections: SectionProgress[] }) => sections

export const sectionsFirst = copyFirst(['sections'], '/sections', sectionsIn)

export function useSections() {
  return useQuery({
    queryKey: ['sections'],
    queryFn: async () => sectionsIn(await withCopy<{ sections: SectionProgress[] }>('/sections')),
    networkMode: 'always',
  })
}

export function rememberedAffixPath(affix: string) {
  return `/affixes/${encodeURIComponent(affix)}/remembered`
}

function affixesIn({ affixes }: { affixes: ListedAffix[] }) {
  return affixes.map((affix) => (isWaiting(rememberedAffixPath(affix.affix)) ? { ...affix, isWaiting: false } : affix))
}

export const affixesFirst = copyFirst(['affixes'], '/affixes', affixesIn)

export function useAffixes() {
  return useQuery({
    queryKey: ['affixes'],
    queryFn: async () => affixesIn(await withCopy<{ affixes: ListedAffix[] }>('/affixes', { load: () => savedFirst(() => api<{ affixes: ListedAffix[] }>('/affixes')) })),
    networkMode: 'always',
  })
}

export function useGuides() {
  return useQuery({
    queryKey: ['guides'],
    queryFn: async () => (await api<{ guides: GuideTitle[] }>('/guides')).guides,
    staleTime: Infinity,
  })
}

export const fromToday = { from: 'today' }
export const fromLearned = { from: 'learned' }
export const fromStudy = { from: 'study' }
export const fromCalendar = { from: 'calendar' }
export type ReadingOrigin = { from?: string; focus?: string; resumes?: boolean }
export const fromListening = { from: 'listening' }
export const fromReading = { from: 'reading' }

const readingsIn = ({ readings }: { readings: ReadingTitle[] }) => readings.filter(({ id }) => !isDeletionWaiting(id)).map(withWaitingChanges)

export const readingsFirst = copyFirst(['readings'], '/readings', readingsIn)

function useListedReadings(isWanted: boolean, isListed: (reading: ReadingTitle) => boolean) {
  return useQuery({
    enabled: isWanted,
    queryKey: ['readings'],
    queryFn: async () => readingsIn(await withCopy<{ readings: ReadingTitle[] }>('/readings')),
    select: useCallback((readings: ReadingTitle[]) => readings.filter(isListed), [isListed]),
    networkMode: 'always',
  })
}

export function useReadings(isWanted = true) {
  const deleted = useDeletedArticles()
  return useListedReadings(isWanted, useCallback(({ id }) => !deleted.has(id), [deleted]))
}

export function useDeletedReadings() {
  const deleted = useDeletedArticles()
  const { data = [] } = useListedReadings(true, useCallback(({ id }) => deleted.has(id), [deleted]))
  return data
}

export function useReading(id: string) {
  return useQuery({
    queryKey: ['readings', id],
    queryFn: async () => {
      if (isDeletionWaiting(Number(id))) throw new ApiError(404, '這篇文章已經刪除')
      return withWaitingChanges(await withCopy<Reading>(`/readings/${id}`, { otherwise: () => offlineReading(id) }))
    },
    select: withShownParagraphs,
    networkMode: 'always',
  })
}

export function useArticleToEdit(id: string) {
  return useQuery({
    queryKey: ['article-to-edit', id],
    queryFn: () => {
      if (isDeletionWaiting(Number(id))) throw new ApiError(404, '這篇文章已經刪除')
      return api<Reading>(`/readings/${id}`)
    },
    staleTime: Infinity,
    gcTime: 0,
    networkMode: 'always',
  })
}

export function useReadingWords(id: string, isWanted = true) {
  return useQuery({
    enabled: isWanted,
    queryKey: ['readings', id, 'words'],
    queryFn: async () => (await withCopy<{ words: ReadingWord[] }>(`/readings/${id}/words`, { otherwise: () => offlineReadingWords(id) })).words,
    staleTime: Infinity,
    gcTime: shortlyKeptMs,
    networkMode: 'always',
  })
}

function finishPath(id: number) {
  return `/readings/${id}/finished`
}

export function useMarkFinished() {
  const queryClient = useQueryClient()
  return (id: number, finished = true, seconds?: number) => {
    const change = { finished, finishedAt: finished ? new Date().toISOString() : null, readSeconds: finished ? seconds : null }
    changeReading(queryClient, id, change)
    saveLater(finishPath(id), finished ? 'PUT' : 'DELETE', seconds === undefined ? undefined : { seconds }, () => queryClient.invalidateQueries({ queryKey: ['readings'] }))
  }
}

export function useLikeReading() {
  const queryClient = useQueryClient()
  return (id: number, liked: boolean) => {
    changeReading(queryClient, id, { liked })
    saveLater(likePath(id), liked ? 'PUT' : 'DELETE', undefined, () => queryClient.invalidateQueries({ queryKey: ['readings'] }))
  }
}

function likePath(id: number) {
  return `/readings/${id}/liked`
}

function changeReading(queryClient: QueryClient, id: number, change: Partial<ReadingTitle>) {
  queryClient.setQueryData<Reading>(['readings', String(id)], (current) => current && { ...current, ...change })
  queryClient.setQueryData<ReadingTitle[]>(['readings'], (titles) => titles?.map((title) => (title.id === id ? { ...title, ...change } : title)))
}

function withWaitingChanges<T extends ReadingTitle>(reading: T): T {
  const liking = waitingMethod(likePath(reading.id))
  const liked = liking ? { liked: liking === 'PUT' } : {}
  if (!isWaiting(finishPath(reading.id))) return { ...reading, ...liked }
  const readSeconds = reading.readSeconds ?? waitingBody<{ seconds: number }>(finishPath(reading.id))?.seconds
  return { ...reading, ...liked, finished: true, finishedAt: reading.finishedAt ?? new Date().toISOString(), readSeconds }
}

export function useSection(id: string) {
  return useQuery({ queryKey: ['sections', id], queryFn: () => withCopy<SectionDetail>(`/sections/${id}`, { otherwise: () => offlineSection(id) }), networkMode: 'always' })
}

export function learnedFirst(words: StudiedWord[]) {
  const learned = words.filter(({ status }) => status !== 'new')
  return learned.length > 0 ? learned : words
}

export function learnedWords<T extends StudiedWord>({ words }: { words: T[] }) {
  return words.filter(({ status }) => status !== 'new')
}

import { useEffect } from 'react'
import { queryOptions, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '@/lib/api'
import { savedCopy, withCopy, withFallback } from '@/lib/copies'
import { isWaiting, savedFirst, saveLater } from '@/lib/outbox'
import { offlineReading, offlineReadingWords, offlineSearch, offlineSection } from './offline-copy'
import type { AffixDetail, Related, Section, Word } from '@/lib/book'

export type SectionProgress = Section & { wordCount: number; learnedCount: number; firmCount: number }
type WordStatus = 'new' | 'learning' | 'firm'
export type StudiedWord = Word & { status: WordStatus; known: boolean; dueInDays: number | null }
export type ReadingWord = StudiedWord & { forgottenLately?: boolean }
export type SectionDetail = Section & { words: StudiedWord[] }
export type SearchResult = StudiedWord & { affix: string; via: Related | null }
export type SearchResults = { words: SearchResult[]; similar: boolean }
export type ReadingTitle = { id: number; title: string; translation: string; page: number; extra: boolean; own: boolean; finished: boolean; gapCount?: number; questionCount?: number; gapsRight?: number | null; questionsRight?: number | null; gapsMissed?: number; questionsMissed?: number; missedOn?: string | null; forgottenCount?: number; wordsLeft?: number }
export type Paragraph = { text: string; translation: string; focus: string[] | null }
export type Question = { question: string; answer: string; distractors: string[]; paragraph: number; explanation: string }
export type Gap = { paragraph: number; answer: string; distractors: string[]; explanation: string }
export type Reading = ReadingTitle & { paragraphs: Paragraph[]; questions?: Question[]; gaps?: Gap[] }
export type GuideTitle = { id: number; title: string }
export type Guide = GuideTitle & { summary: string[]; pages: { number: number; width: number; height: number }[] }
export type ListedAffix = AffixDetail & {
  affix: string
  sectionId: number | null
  learned: boolean
  timesForgotten: number
  isWaiting?: boolean
}

export function searchQuery(text: string) {
  return queryOptions({
    queryKey: ['sections', 'search', text],
    queryFn: () => withFallback(api<SearchResults>(`/words?q=${encodeURIComponent(text)}`), () => offlineSearch(text)),
    networkMode: 'always',
  })
}

export function lookupText(focus: string) {
  return focus.toLowerCase()
}

export function useSections() {
  return useQuery({
    queryKey: ['sections'],
    queryFn: async () => (await withCopy<{ sections: SectionProgress[] }>('/sections')).sections,
    networkMode: 'always',
  })
}

export function rememberedAffixPath(affix: string) {
  return `/affixes/${encodeURIComponent(affix)}/remembered`
}

export function useAffixes() {
  return useQuery({
    queryKey: ['affixes'],
    queryFn: async () => {
      const { affixes } = await withCopy<{ affixes: ListedAffix[] }>('/affixes', { load: () => savedFirst(() => api<{ affixes: ListedAffix[] }>('/affixes')) })
      return affixes.map((affix) => (isWaiting(rememberedAffixPath(affix.affix)) ? { ...affix, isWaiting: false } : affix))
    },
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
export type ReadingOrigin = { from?: string; focus?: string; resumes?: boolean }
export const fromQuestions = { from: 'questions' }
export const fromListening = { from: 'listening' }
export const fromReading = { from: 'reading' }

export function useReadings(isWanted = true) {
  useKeptReadings(isWanted)
  return useQuery({
    enabled: isWanted,
    queryKey: ['readings'],
    queryFn: async () => (await withCopy<{ readings: ReadingTitle[] }>('/readings')).readings.map(withWaitingFinish),
    networkMode: 'always',
  })
}

function useKeptReadings(isWanted: boolean) {
  const queryClient = useQueryClient()
  useEffect(() => {
    const isLoaded = () => queryClient.getQueryData(['readings']) !== undefined
    if (!isWanted || isLoaded()) return
    void savedCopy<{ readings: ReadingTitle[] }>('/readings').then(
      (copy) => copy && !isLoaded() && queryClient.setQueryData(['readings'], copy.readings.map(withWaitingFinish), { updatedAt: 0 }),
      () => undefined,
    )
  }, [queryClient, isWanted])
}

export function useReading(id: string) {
  return useQuery({
    queryKey: ['readings', id],
    queryFn: async () => withWaitingFinish(await withCopy<Reading>(`/readings/${id}`, { otherwise: () => offlineReading(id) })),
    networkMode: 'always',
  })
}

export function useReadingWords(id: string, isWanted = true) {
  return useQuery({
    enabled: isWanted,
    queryKey: ['readings', id, 'words'],
    queryFn: async () => (await withCopy<{ words: ReadingWord[] }>(`/readings/${id}/words`, { otherwise: () => offlineReadingWords(id) })).words,
    staleTime: Infinity,
    networkMode: 'always',
  })
}

function finishPath(id: number) {
  return `/readings/${id}/finished`
}

export function useMarkFinished() {
  const queryClient = useQueryClient()
  return (id: number, finished = true) => {
    queryClient.setQueryData<Reading>(['readings', String(id)], (current) => current && { ...current, finished })
    queryClient.setQueryData<ReadingTitle[]>(['readings'], (titles) => titles?.map((title) => (title.id === id ? { ...title, finished } : title)))
    saveLater(finishPath(id), finished ? 'PUT' : 'DELETE', undefined, () => queryClient.invalidateQueries({ queryKey: ['readings'] }))
  }
}

function withWaitingFinish<T extends ReadingTitle>(reading: T): T {
  return isWaiting(finishPath(reading.id)) ? { ...reading, finished: true } : reading
}

export function useSection(id: string) {
  return useQuery({ queryKey: ['sections', id], queryFn: () => withCopy<SectionDetail>(`/sections/${id}`, { otherwise: () => offlineSection(id) }), networkMode: 'always' })
}

export function learnedWords({ words }: SectionDetail) {
  return words.filter(({ status }) => status !== 'new')
}

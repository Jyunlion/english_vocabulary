import { useEffect } from 'react'
import { queryOptions, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '@/lib/api'
import type { Related, Section, Sense, Word, WordPart } from '@/lib/book'

export type SectionProgress = Section & { wordCount: number; learnedCount: number; firmCount: number }
export type WordStatus = 'new' | 'learning' | 'firm'
export type StudiedWord = Word & { status: WordStatus; known: boolean; dueInDays: number | null }
export type SectionDetail = Section & { words: StudiedWord[] }
export type SearchResult = StudiedWord & { affix: string; via: Related | null }
export type SearchResults = { words: SearchResult[]; similar: boolean }
export type ReadingTitle = { id: number; title: string; translation: string; page: number; extra: boolean; own: boolean; finished: boolean }
export type Paragraph = { text: string; translation: string; focus: string[] | null }
export type Reading = ReadingTitle & { paragraphs: Paragraph[]; glosses?: Record<string, string> }
export type GuideTitle = { id: number; title: string }
export type Guide = GuideTitle & { summary: string[]; pages: { number: number; width: number; height: number }[] }
export type ListedAffix = {
  affix: string
  variants: string[]
  meaning: string
  translation: string
  sectionId: number | null
  learned: boolean
  timesForgotten: number
  sample: { headword: string; parts: WordPart[]; senses: Sense[] }
}

const mostKeptLookups = 60
const lookupsKeptMs = 60 * 60 * 1000

export function searchQuery(text: string) {
  return queryOptions({
    queryKey: ['sections', 'search', text],
    queryFn: () => api<SearchResults>(`/words?q=${encodeURIComponent(text)}`),
  })
}

export function lookupText(focus: string) {
  return focus.toLowerCase()
}

export function useKeptLookups(paragraphs: Paragraph[]) {
  const queryClient = useQueryClient()
  useEffect(() => {
    let left = false
    async function keepLookups() {
      const texts = new Set(paragraphs.flatMap(({ focus }) => focus ?? []).map(lookupText))
      for (const text of [...texts].slice(0, mostKeptLookups)) {
        if (left) return
        await queryClient.prefetchQuery({ ...searchQuery(text), staleTime: lookupsKeptMs, gcTime: lookupsKeptMs })
      }
    }
    void keepLookups()
    return () => {
      left = true
    }
  }, [paragraphs, queryClient])
}

export function useSections() {
  return useQuery({
    queryKey: ['sections'],
    queryFn: async () => (await api<{ sections: SectionProgress[] }>('/sections')).sections,
  })
}

export function useAffixes() {
  return useQuery({
    queryKey: ['affixes'],
    queryFn: async () => (await api<{ affixes: ListedAffix[] }>('/affixes')).affixes,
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
export const fromStudy = { from: 'study' }

export function useReadings() {
  return useQuery({
    queryKey: ['readings'],
    queryFn: async () => (await api<{ readings: ReadingTitle[] }>('/readings')).readings,
  })
}

export function useSection(id: string) {
  return useQuery({ queryKey: ['sections', id], queryFn: () => api<SectionDetail>(`/sections/${id}`) })
}

export function learnedWords({ words }: SectionDetail) {
  return words.filter(({ status }) => status !== 'new')
}

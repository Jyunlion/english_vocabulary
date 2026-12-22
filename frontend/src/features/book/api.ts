import { queryOptions, useQuery } from '@tanstack/react-query'
import { api } from '@/lib/api'
import type { Related, Section, Word } from '@/lib/book'

export type SectionProgress = Section & { wordCount: number; learnedCount: number; firmCount: number }
export type WordStatus = 'new' | 'learning' | 'firm'
export type StudiedWord = Word & { status: WordStatus }
export type SectionDetail = Section & { words: StudiedWord[] }
export type SearchResult = StudiedWord & { affix: string; via: Related | null }
export type SearchResults = { words: SearchResult[]; similar: boolean }
export type ReadingTitle = { id: number; title: string; translation: string; page: number; extra: boolean; finished: boolean }
export type Paragraph = { text: string; translation: string; focus: string[] | null }
export type Reading = ReadingTitle & { paragraphs: Paragraph[] }

export function searchQuery(text: string) {
  return queryOptions({
    queryKey: ['sections', 'search', text],
    queryFn: () => api<SearchResults>(`/words?q=${encodeURIComponent(text)}`),
  })
}

export const fromToday = { from: 'today' }

export function useReadings() {
  return useQuery({
    queryKey: ['readings'],
    queryFn: async () => (await api<{ readings: ReadingTitle[] }>('/readings')).readings,
  })
}

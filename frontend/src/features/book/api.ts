import type { Section, Word } from '@/lib/book'

export type SectionProgress = Section & { wordCount: number; learnedCount: number; firmCount: number }
export type WordStatus = 'new' | 'learning' | 'firm'
export type StudiedWord = Word & { status: WordStatus }
export type SectionDetail = Section & { words: StudiedWord[] }
export type SearchResult = StudiedWord & { affix: string }
export type SearchResults = { words: SearchResult[]; similar: boolean }
export type ReadingTitle = { id: number; title: string; translation: string; page: number }
export type Paragraph = { text: string; translation: string; focus: string[] | null }
export type Reading = ReadingTitle & { paragraphs: Paragraph[] }

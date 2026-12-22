import type { Section, Word } from '@/lib/book'

export type SectionProgress = Section & { wordCount: number; learnedCount: number; firmCount: number }
export type WordStatus = 'new' | 'learning' | 'firm'
export type SectionDetail = Section & { words: (Word & { status: WordStatus })[] }

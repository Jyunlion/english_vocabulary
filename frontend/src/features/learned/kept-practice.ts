import type { StudiedWord } from '@/features/book/api'
import type { Clue } from '@/features/study/card'
import { keep, kept } from '@/lib/kept-today'

export type Practice = { clue: Clue | null; total: number; pending: StudiedWord[] }
type Stored = { chosen: string; clue: Clue; total: number; pending: number[] }

const storageKey = 'practice'

export function readingPath(id: number | string) {
  return `/readings/${id}`
}

export function keepPractice(chosen: string, { clue, total, pending }: Practice) {
  if (clue) keep(storageKey, { chosen, clue, total, pending: pending.map(({ id }) => id) } satisfies Stored)
}

export function practiceLeft(chosen: string) {
  const stored = kept<Stored>(storageKey)
  return stored?.chosen === chosen ? stored.pending.length : 0
}

export function resumePractice(chosen: string, words: StudiedWord[]): Practice {
  const stored = kept<Stored>(storageKey)
  if (stored?.chosen === chosen) {
    const pending = stored.pending.flatMap((id) => words.find((word) => word.id === id) ?? [])
    if (pending.length > 0) return { clue: stored.clue, total: stored.total, pending }
  }
  return { clue: null, total: words.length, pending: shuffled(words) }
}

function shuffled<T>(items: T[]) {
  return items
    .map((item) => ({ item, order: Math.random() }))
    .sort((a, b) => a.order - b.order)
    .map(({ item }) => item)
}

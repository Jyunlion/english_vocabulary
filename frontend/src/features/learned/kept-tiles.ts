import { keep, kept, keptBefore } from '@/lib/kept-today'

const storageKey = 'practice-tiles'

export type TileCounts = { again: number; others: number }

const usualCounts: TileCounts = { again: 4, others: 10 }

export function keptTileCounts() {
  return kept<TileCounts>(storageKey) ?? keptBefore<TileCounts>(storageKey) ?? usualCounts
}

export function keepTileCounts(counts: TileCounts) {
  keep(storageKey, counts)
}

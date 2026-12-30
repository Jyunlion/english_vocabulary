import type { StudiedWord } from '@/features/book/api'
import { keep, kept } from '@/lib/kept-today'

const storageKey = 'asked-tomorrow'

export function askedTomorrow() {
  return kept<number[]>(storageKey) ?? []
}

export function rememberAskedTomorrow(wordIds: number[]) {
  keep(storageKey, [...new Set([...askedTomorrow(), ...wordIds])])
}

export function dueTomorrow(words: Pick<StudiedWord, 'id' | 'dueInDays'>[]) {
  return words.flatMap(({ id, dueInDays }) => (dueInDays === 1 ? [id] : []))
}

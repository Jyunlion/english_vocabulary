import type { StudiedWord } from '@/features/book/api'
import { keep, kept } from '@/lib/kept-today'

const storageKey = 'asked-tomorrow'

export function askedTomorrow() {
  return kept<number[]>(storageKey) ?? []
}

export function rememberAskedTomorrow(wordIds: number[]) {
  keep(storageKey, [...new Set([...askedTomorrow(), ...wordIds])])
}

export function firstTomorrow(words: Pick<StudiedWord, 'id' | 'firstTomorrow'>[]) {
  return words.flatMap(({ id, firstTomorrow }) => (firstTomorrow ? [id] : []))
}

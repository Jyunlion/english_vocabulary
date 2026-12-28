import { useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '@/lib/api'
import type { Sense, Word } from '@/lib/book'
import { savedFirst, saveLater } from '@/lib/outbox'
import { createUUID } from '@/lib/uuid'

export type UnlearnedWord = { id: number; headword: string; page: number; senses: Sense[] } & Pick<Word, 'frequency'>
type Place = Pick<UnlearnedWord, 'id' | 'page' | 'frequency'>

export const wordsAtATime = 20

const placeKey = 'known-words-place'
const changedQueries = ['sections', 'summary', 'learned', 'affixes']

export function useUnlearnedWords() {
  return useQuery({
    queryKey: ['unlearned-words'],
    queryFn: async () => (await savedFirst(() => api<{ words: UnlearnedWord[] }>('/unlearned-words'))).words,
    networkMode: 'always',
    staleTime: Infinity,
    gcTime: 0,
  })
}

export function useMarkKnown() {
  const queryClient = useQueryClient()
  const refresh = () => changedQueries.forEach((key) => void queryClient.invalidateQueries({ queryKey: [key] }))
  return {
    mark(wordId: number) {
      const reviewId = createUUID()
      saveLater(`/words/${wordId}/known/${reviewId}`, 'PUT', undefined, refresh)
      return reviewId
    },
    unmark: (wordId: number, reviewId: string) => saveLater(`/words/${wordId}/reviews/${reviewId}`, 'DELETE', undefined, refresh),
  }
}

export function keepPlace(word: UnlearnedWord | undefined) {
  try {
    if (word) localStorage.setItem(placeKey, JSON.stringify({ id: word.id, page: word.page, frequency: word.frequency } satisfies Place))
    else localStorage.removeItem(placeKey)
  } catch {
    return
  }
}

export function keptPlaceIn(words: UnlearnedWord[]) {
  const place = readPlace()
  if (!place) return 0
  const same = words.findIndex(({ id }) => id === place.id)
  return Math.max(0, same >= 0 ? same : words.findIndex((word) => isAtOrAfter(word, place)))
}

const ranks = { common: 1, '': 2, rare: 3 }

function isAtOrAfter(word: UnlearnedWord, place: Place) {
  const gap = ranks[word.frequency ?? ''] - ranks[place.frequency ?? '']
  return gap > 0 || (gap === 0 && word.page >= place.page)
}

function readPlace() {
  try {
    return JSON.parse(localStorage.getItem(placeKey) ?? 'null') as Place | null
  } catch {
    return null
  }
}

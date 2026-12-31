import { useQuery, useQueryClient } from '@tanstack/react-query'
import { dropFromTomorrow } from '@/features/study/kept-session'
import { api } from '@/lib/api'
import type { Sense, Word } from '@/lib/book'
import { copyKeeper, savedCopy, withFallback } from '@/lib/copies'
import { savedFirst, saveLater, waitingUnder } from '@/lib/outbox'
import { createUUID } from '@/lib/uuid'
import type { StudiedWord } from './api'
import { offlineWords } from './offline-copy'

export type UnlearnedWord = { id: number; headword: string; page: number; senses: Sense[] } & Pick<Word, 'frequency'>
type Place = Pick<UnlearnedWord, 'id' | 'page' | 'frequency'>

export const wordsAtATime = 20

const path = '/unlearned-words'
const placeKey = 'known-words-place'
const changedQueries = ['sections', 'summary', 'learned', 'affixes']

export function useUnlearnedWords() {
  return useQuery({
    queryKey: ['unlearned-words'],
    queryFn: () => withFallback(savedFirst(loadUnlearnedWords), offlineUnlearnedWords),
    networkMode: 'always',
    staleTime: Infinity,
    gcTime: 0,
  })
}

async function loadUnlearnedWords() {
  const keepCopy = copyKeeper()
  const { words } = await api<{ words: UnlearnedWord[] }>(path)
  keepUnlearnedWords(words, keepCopy)
  return words
}

export function keepUnlearnedWords(words: UnlearnedWord[], keepCopy = copyKeeper()) {
  void keepCopy(path, { words }).catch(() => undefined)
}

async function offlineUnlearnedWords() {
  const everyWord = await offlineWords()
  if (!everyWord) return undefined
  const listed = await savedCopy<{ words: UnlearnedWord[] }>(path)
  return unlearnedIn(everyWord, { listed: listed?.words, waiting: waitingUnder('/words') })
}

type Changes = { listed?: UnlearnedWord[]; waiting: Pick<ReturnType<typeof waitingUnder>[number], 'path' | 'method'>[] }

export function unlearnedIn(words: StudiedWord[], { listed, waiting }: Changes): UnlearnedWord[] {
  const nameOf = ({ headword }: { headword: string }) => headword.toLowerCase()
  const started = startedIn(waiting)
  const met = new Set(words.filter(({ id, dueInDays }) => dueInDays !== null || started.has(id)).map(nameOf))
  const lastListed = listed && new Set(listed.map(nameOf))
  const left = words.filter((word) => !met.has(nameOf(word)) && (!lastListed || lastListed.has(nameOf(word))))
  const firsts = new Map<string, StudiedWord>()
  for (const word of left) if (!firsts.has(nameOf(word))) firsts.set(nameOf(word), word)
  return [...firsts.values()].sort((a, b) => rankOf(a) - rankOf(b))
}

function startedIn(waiting: Changes['waiting']) {
  const started = new Set<number>()
  for (const { path, method } of waiting) {
    const [, , id, kind] = path.split('/')
    if (method === 'PUT' && (kind === 'known' || kind === 'card')) started.add(Number(id))
    if (method === 'DELETE' && kind === 'reviews') started.delete(Number(id))
  }
  return started
}

export function useMarkKnown() {
  const queryClient = useQueryClient()
  const refresh = () => changedQueries.forEach((key) => void queryClient.invalidateQueries({ queryKey: [key] }))
  return {
    mark({ id, headword }: Pick<UnlearnedWord, 'id' | 'headword'>) {
      const reviewId = createUUID()
      saveLater(`/words/${id}/known/${reviewId}`, 'PUT', undefined, refresh)
      dropFromTomorrow(headword)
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

function rankOf({ frequency }: Pick<UnlearnedWord, 'frequency'>) {
  return ranks[frequency ?? '']
}

function isAtOrAfter(word: UnlearnedWord, place: Place) {
  const gap = rankOf(word) - rankOf(place)
  return gap > 0 || (gap === 0 && word.page >= place.page)
}

function readPlace() {
  try {
    return JSON.parse(localStorage.getItem(placeKey) ?? 'null') as Place | null
  } catch {
    return null
  }
}

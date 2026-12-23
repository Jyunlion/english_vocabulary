import { useQuery, useQueryClient } from '@tanstack/react-query'
import type { Reading, StudiedWord } from '@/features/book/api'
import { api } from '@/lib/api'
import { withCopy } from '@/lib/copies'
import { sentences } from '@/lib/use-read-aloud'
import { saveLater, savedFirst } from '@/lib/outbox'

export type SavedWord = { id: number; term: string; meaning: string; sentence: string; focus: string; isWaiting: boolean }

const queryKey = ['saved-words']
const path = '/saved-words'
const firstStudiedId = 10_000_000
const longestSentence = 1000

export function savedWordPath(term: string) {
  return `${path}/${encodeURIComponent(term)}`
}

export function useSavedWords() {
  return useQuery({
    queryKey,
    queryFn: async () => (await withCopy<{ words: SavedWord[] }>(path, { load: () => savedFirst(() => api<{ words: SavedWord[] }>(path)) })).words,
    networkMode: 'always',
  })
}

export function useSaveWord() {
  const queryClient = useQueryClient()

  function change(update: (words: SavedWord[]) => SavedWord[]) {
    queryClient.setQueryData<SavedWord[]>(queryKey, (words = []) => update(words))
  }

  function refresh() {
    void queryClient.invalidateQueries({ queryKey })
  }

  function save(term: string, meaning: string, sentence: string, focus: string) {
    const kept = sentence.length <= longestSentence ? sentence : ''
    change((words) => [{ id: -Date.now(), term, meaning, sentence: kept, focus, isWaiting: true }, ...words.filter((word) => word.term !== term)])
    saveLater(savedWordPath(term), 'PUT', { meaning, sentence: kept, focus }, refresh)
  }

  function remove(term: string) {
    change((words) => words.filter((word) => word.term !== term))
    saveLater(savedWordPath(term), 'DELETE', undefined, refresh)
  }

  return { save, remove }
}

export function sentenceWith(text: string, word: string) {
  return sentences(text).find((sentence) => sentence.split(/[^A-Za-z’'-]+/).includes(word)) ?? ''
}

export function asStudied({ id, term, meaning, sentence, focus }: SavedWord): StudiedWord {
  return {
    id: -(firstStudiedId + id),
    headword: term,
    isSaved: true,
    senses: [{ partOfSpeech: '', meaning }],
    examples: sentence.includes(focus) && focus ? [{ text: sentence, translation: meaning, focus: [focus], audio: null }] : [],
    sectionId: 0,
    page: 0,
    track: 0,
    note: '',
    story: null,
    pronunciations: [],
    audio: null,
    parts: null,
    related: null,
    status: 'learning',
    known: false,
    dueInDays: null,
  }
}

export function savedIn(reading?: Reading, words: SavedWord[] = []) {
  return words.filter(({ sentence }) => sentence && reading?.paragraphs.some(({ text }) => text.includes(sentence)))
}

export function waitingWords(words: SavedWord[]) {
  return words.filter(({ isWaiting }) => isWaiting).map(asStudied)
}

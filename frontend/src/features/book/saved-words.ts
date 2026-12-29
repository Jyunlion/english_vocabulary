import { useQuery, useQueryClient } from '@tanstack/react-query'
import type { Reading, StudiedWord } from '@/features/book/api'
import { api } from '@/lib/api'
import { withCopy } from '@/lib/copies'
import { copyFirst } from '@/lib/copy-first'
import { saveLater, savedFirst, waitingUnder } from '@/lib/outbox'
import { withoutLoneQuotes } from '@/lib/sense-here'

export type SavedWord = { id: number; term: string; meaning: string; sentence: string; focus: string; isWaiting: boolean }

const queryKey = ['saved-words']
const path = '/saved-words'
const firstStudiedId = 10_000_000
const longestSentence = 1000

export function savedWordPath(term: string) {
  return `${path}/${encodeURIComponent(term)}`
}

function savedWordsIn({ words }: { words: SavedWord[] }) {
  return withWaitingChanges(words).map((word) => ({ ...word, sentence: withoutLoneQuotes(word.sentence) }))
}

export const savedWordsFirst = copyFirst(queryKey, path, savedWordsIn)

export function useSavedWords() {
  return useQuery({
    queryKey,
    queryFn: async () => savedWordsIn(await withCopy<{ words: SavedWord[] }>(path, { load: () => savedFirst(() => api<{ words: SavedWord[] }>(path)) })),
    networkMode: 'always',
  })
}

export function withWaitingChanges(saved: SavedWord[]) {
  return waitingUnder(path).reduce((words, { path: changed, method, body }, index) => {
    const [encoded, remembered] = changed.slice(path.length + 1).split('/')
    const term = decodeURIComponent(encoded)
    if (remembered) return words.map((word) => (word.term === term ? { ...word, isWaiting: method === 'DELETE' } : word))
    const others = words.filter((word) => word.term !== term)
    if (method === 'DELETE') return others
    const details = body as Pick<SavedWord, 'meaning' | 'sentence' | 'focus'>
    return [{ id: -(index + 1), term, isWaiting: true, ...details }, ...others]
  }, saved)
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

function asStudied({ id, term, meaning, sentence, focus }: SavedWord): StudiedWord {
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

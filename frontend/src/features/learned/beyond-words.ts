import { useQuery } from '@tanstack/react-query'
import type { StudiedWord } from '@/features/book/api'
import { api } from '@/lib/api'
import type { WordPart } from '@/lib/book'
import { withCopy } from '@/lib/copies'
import { isWaiting, savedFirst } from '@/lib/outbox'

const path = '/beyond-words'
const firstBeyondId = 30_000_000

type BeyondWord = { id: number; headword: string; partOfSpeech: string; meaning: string; parts: WordPart[]; origin: string; text: string; translation: string; wrong: string[] }
type BeyondWords = { remembered: number; waiting: number; words: BeyondWord[] }

export function beyondWordPath(headword: string) {
  return `${path}/${encodeURIComponent(headword)}/remembered`
}

export function useBeyondWords(enabled = true) {
  return useQuery({
    queryKey: ['beyond-words'],
    queryFn: async () => {
      const { remembered, waiting, words } = await withCopy<BeyondWords>(path, { load: () => savedFirst(() => api<BeyondWords>(path)) })
      const unanswered = words.filter(({ headword }) => !isWaiting(beyondWordPath(headword)))
      return { guessed: remembered + words.length - unanswered.length, waiting, words: unanswered.map(questionOf) }
    },
    enabled,
    networkMode: 'always',
  })
}

function questionOf({ id, headword, partOfSpeech, meaning, parts, origin, text, translation, wrong }: BeyondWord): StudiedWord {
  return {
    id: -(firstBeyondId + id),
    headword,
    senses: [{ partOfSpeech, meaning: meaning.replaceAll('，', '；') }],
    parts,
    origin,
    beyond: { sentence: { text, translation, focus: [headword] }, wrong },
    sectionId: 0,
    page: 0,
    track: 0,
    note: '',
    story: null,
    pronunciations: [],
    audio: null,
    related: null,
    examples: [],
    status: 'learning',
    known: false,
    dueInDays: null,
  }
}

import type { StudiedWord } from '@/features/book/api'
import { groupRelated } from '@/lib/book'

const mostPerWord = 100

export function derivativesOf(words: StudiedWord[]): StudiedWord[] {
  const derivatives = words.flatMap((word) =>
    groupRelated(word.related)
      .filter(({ relation, senses }) => relation === 'derivative' && senses.some(({ meaning }) => meaning))
      .map(({ term, senses }, index) => ({
        ...word,
        id: -(word.id * mostPerWord + index),
        headword: term,
        senses,
        derivedFrom: { headword: word.headword, senses: word.senses },
        pronunciations: [],
        audio: null,
        parts: null,
        related: null,
        examples: [],
        story: null,
        newSentence: null,
        ownSentences: [],
        note: '',
      })),
  )
  const headwords = new Set(words.map(({ headword }) => headword))
  const terms = new Map(derivatives.filter(({ headword }) => !headwords.has(headword)).map((derivative) => [derivative.headword, derivative]))
  return [...terms.values()]
}

import type { StudiedWord } from '@/features/book/api'
import { groupRelated } from '@/lib/book'

const mostPerWord = 100

export function relatedTermsOf(words: StudiedWord[]): StudiedWord[] {
  const related = words.flatMap((word) =>
    groupRelated(word.related)
      .filter(({ senses }) => senses.some(({ meaning }) => meaning))
      .map(({ relation, term, senses }, index) => ({
        ...word,
        id: -(word.id * mostPerWord + index),
        headword: term,
        senses,
        relatedTo: { headword: word.headword, senses: word.senses, relation, parts: relation === 'derivative' ? word.parts : null, origin: relation === 'derivative' ? word.origin : undefined, example: (word.examples ?? []).find(({ focus }) => focus && focus.length > 0) ?? null },
        pronunciations: [],
        audio: null,
        parts: null,
        related: null,
        examples: [],
        story: null,
        newSentence: null,
        pattern: null,
        collocation: null,
        wordForm: null,
        nearSynonym: null,
        ownSentences: [],
        note: '',
      })),
  )
  const headwords = new Set(words.map(({ headword }) => headword))
  const terms = new Map(related.filter(({ headword }) => !headwords.has(headword)).map((term) => [term.headword, term]))
  return [...terms.values()]
}

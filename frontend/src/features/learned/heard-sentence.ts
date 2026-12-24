import type { StudiedWord } from '@/features/book/api'
import { shortMeaning, type Clip, type Example, type Option } from '@/lib/book'
import { typosBetween } from '@/lib/typos'
import { shuffled } from './kept-practice'

export type HeardSentence = Example & { focus: string[]; audio: Clip }

const wrongOptions = 3

export function heardSentence({ headword, examples }: Pick<StudiedWord, 'headword' | 'examples'>) {
  return examples.find((example): example is HeardSentence => example.audio !== null && example.focus?.[0]?.toLowerCase() === headword.toLowerCase()) ?? null
}

export function similarSoundingOptions(word: StudiedWord, pool: StudiedWord[]): Option[] {
  const sentence = heardSentence(word)?.text.toLowerCase() ?? ''
  const wrong = new Map<string, StudiedWord>()
  for (const candidate of shuffled(pool).toSorted((a, b) => difference(a, word) - difference(b, word))) {
    const term = candidate.headword.toLowerCase()
    if (wrong.size === wrongOptions) break
    if (!sentence.includes(term) && !soundsTheSame(candidate, word) && !wrong.has(term)) wrong.set(term, candidate)
  }
  return [word, ...wrong.values()].map(({ headword, senses }) => ({ term: headword, meaning: shortMeaning(senses) }))
}

function difference(a: StudiedWord, b: StudiedWord) {
  return shareChanged(a.headword.toLowerCase(), b.headword.toLowerCase()) + shareChanged(soundsOf(a), soundsOf(b))
}

function shareChanged(from: string, to: string) {
  return typosBetween(from, to) / Math.max(from.length, to.length, 1)
}

function soundsOf({ pronunciations }: StudiedWord) {
  return (pronunciations[0] ?? '').replace(/[^\p{L}]/gu, '')
}

function soundsTheSame(a: StudiedWord, b: StudiedWord) {
  return a.pronunciations.some((sound) => b.pronunciations.includes(sound))
}

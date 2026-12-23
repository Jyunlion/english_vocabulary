import type { StudiedWord } from '@/features/book/api'
import { shortMeaning, type Option } from '@/lib/book'
import { shuffled } from './kept-practice'

type Candidate = StudiedWord & { looksLike?: string }

const wrongOptions = 3
const commonLetters = new Set('的地得不有使被人在於或和與是了上下一以為')

export function withMeaningOptions(words: Candidate[], others: Candidate[] = []): Candidate[] {
  const pool = [...words, ...others]
  return words.map((word) => {
    if (word.options || word.relatedTo) return word
    const wrong = wrongOptionsFor(word, pool)
    return wrong.length < wrongOptions ? word : { ...word, options: [optionOf(word), ...wrong] }
  })
}

function wrongOptionsFor(word: Candidate, pool: Candidate[]): Option[] {
  const partsOfSpeech = new Set(word.senses.map(({ partOfSpeech }) => partOfSpeech))
  const lookalikes = new Set(word.looksLike?.split('、'))
  const ranked = shuffled(pool).toSorted((a, b) => rank(a) - rank(b))
  const sameTerm = [word, ...pool.filter(({ headword }) => isSameTerm(headword, word.headword))]
  const chosen: Option[] = []
  for (const candidate of ranked) {
    if (chosen.length === wrongOptions) break
    const option = optionOf(candidate)
    const isAlsoRight = lookalikes.has(candidate.headword) ? saysTheSame : sharesMeaning
    if (isAlsoRight(option.meaning, sameTerm)) continue
    if (chosen.some(({ term, meaning }) => isSameTerm(term, option.term) || meaning === option.meaning)) continue
    chosen.push(option)
  }
  return chosen

  function rank({ headword, senses }: Candidate) {
    if (lookalikes.has(headword)) return 0
    return senses.some(({ partOfSpeech }) => partsOfSpeech.has(partOfSpeech)) ? 1 : 2
  }
}

function sharesMeaning(meaning: string, words: Candidate[]) {
  const known = new Set(words.flatMap(({ senses }) => senses.flatMap((sense) => meaningLetters(sense.meaning))))
  return meaningLetters(meaning).some((letter) => known.has(letter))
}

function saysTheSame(meaning: string, words: Candidate[]) {
  const known = words.flatMap(({ senses }) => senses.flatMap((sense) => plainMeanings(sense.meaning)))
  return plainMeanings(meaning).some((plain) => known.some((other) => other.includes(plain) || plain.includes(other)))
}

function plainMeanings(meaning: string) {
  return meaning.split(/[；，、]/).map((part) => meaningLetters(part).join('')).filter(Boolean)
}

function meaningLetters(meaning: string) {
  return [...meaning].filter((letter) => /\p{Script=Han}/u.test(letter) && !commonLetters.has(letter))
}

function optionOf({ headword, senses }: Candidate): Option {
  return { term: headword, meaning: shortMeaning(senses) }
}

function isSameTerm(a: string, b: string) {
  return a.toLowerCase() === b.toLowerCase()
}

import type { StudiedWord } from '@/features/book/api'
import { shortMeaning, type Option } from '@/lib/book'
import { meansAlike } from './affix-likeness'
import { shuffled } from './kept-practice'

type Candidate = StudiedWord & { looksLike?: string }

const wrongOptions = 3
const mostResembling = 2
const sharedStart = 3
const sharedEnd = 4
const commonLetters = new Set('的地得不有使被人在於或和與是了上下一以為')

export function withMeaningOptions(words: Candidate[], others: Candidate[] = []): Candidate[] {
  const pool = [...words, ...others]
  return words.map((word) => {
    if (word.options || word.relatedTo) return word
    const wrong = wrongOptionsFor(word, pool)
    return wrong.length < wrongOptions ? word : { ...word, options: [optionOf(word), ...wrong] }
  })
}

export function fillIn({ headword, newSentence, options }: StudiedWord) {
  const isBaseForm = newSentence?.focus?.[0]?.toLowerCase() === headword.toLowerCase()
  return isBaseForm && options ? newSentence : null
}

export function withOtherOptions(word: Candidate, pool: Candidate[]): Candidate {
  if (word.relatedTo) return word.nextOptions ? { ...word, options: word.nextOptions, nextOptions: word.options } : word
  const [renewed] = withMeaningOptions([{ ...word, options: undefined }], pool)
  return renewed.options ? renewed : word
}

function wrongOptionsFor(word: Candidate, pool: Candidate[]): Option[] {
  const partsOfSpeech = new Set(word.senses.map(({ partOfSpeech }) => partOfSpeech))
  const lookalikes = new Set(word.looksLike?.split('、'))
  const candidates = shuffled(pool)
  const resembling = new Set(candidates.filter((candidate) => hasSameKind(candidate) && resembles(candidate.headword, word.headword)).slice(0, mostResembling))
  const ranked = candidates.toSorted((a, b) => rank(a) - rank(b))
  const sameTerm = [word, ...pool.filter(({ headword }) => isSameTerm(headword, word.headword))]
  const nearSynonyms = new Set(sameTerm.flatMap(({ nearSynonym }) => nearSynonym?.others.map(({ headword }) => headword) ?? []))
  const isWrong = remembering((candidate: Candidate) => {
    if (nearSynonyms.has(candidate.headword)) return false
    if (word.listedAffix && candidate.listedAffix) return candidate.headword !== word.headword && !meansAlike(word.listedAffix, candidate.listedAffix)
    const isAlsoRight = lookalikes.has(candidate.headword) ? saysTheSame : sharesMeaning
    return !isAlsoRight(optionOf(candidate).meaning, sameTerm)
  })
  const chosen: Candidate[] = []
  for (const allowsAlike of [false, true]) {
    for (const candidate of ranked) {
      if (chosen.length === wrongOptions) break
      if (!isWrong(candidate)) continue
      const { term, meaning } = optionOf(candidate)
      const isRepeated = chosen.some((other) => isSameTerm(other.headword, term) || optionOf(other).meaning === meaning)
      if (!isRepeated && (allowsAlike || !sharesMeaning(meaning, chosen))) chosen.push(candidate)
    }
  }
  return chosen.map(optionOf)

  function hasSameKind({ senses }: Candidate) {
    return senses.every(({ partOfSpeech }) => partsOfSpeech.has(partOfSpeech))
  }

  function rank(candidate: Candidate) {
    if (lookalikes.has(candidate.headword)) return 0
    if (resembling.has(candidate)) return 1
    if (hasSameKind(candidate)) return 2
    return candidate.senses.some(({ partOfSpeech }) => partsOfSpeech.has(partOfSpeech)) ? 3 : 4
  }
}

function remembering<Item>(check: (item: Item) => boolean) {
  const checked = new Map<Item, boolean>()
  return (item: Item) => {
    const result = checked.get(item) ?? check(item)
    checked.set(item, result)
    return result
  }
}

function resembles(a: string, b: string) {
  return !isSameTerm(a, b) && (a.slice(0, sharedStart) === b.slice(0, sharedStart) || a.slice(-sharedEnd) === b.slice(-sharedEnd))
}

export function sharesMeaning(meaning: string, words: Candidate[]) {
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

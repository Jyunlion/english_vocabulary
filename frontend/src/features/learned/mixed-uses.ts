import type { StudiedWord } from '@/features/book/api'
import type { Learned } from './api'
import { keep, kept } from '@/lib/kept-today'
import { practiceLeft, shuffled, wordIdsIn } from './kept-practice'
import type { UseClue } from './missed-uses'
import { standingsByUse, type UseStanding } from './use-results'

export const mixedUsesKey = 'mixed-uses'
export const mixedSize = 10
const askedKey = 'uses-asked'

type Kind = { clue: UseClue; words: StudiedWord[] }
type Asks = Record<number, UseClue>
export type MixedUses = { words: StudiedWord[]; asks: Asks }

const evenShares = [3, 3, 2, 2]
const weakestShares = [4, 2, 2, 2]

function kindsOf({ wordForms = [], patterns = [], collocations = [], nearSynonyms = [] }: Learned): Kind[] {
  const kinds: Kind[] = [
    { clue: 'word-form', words: wordForms },
    { clue: 'preposition', words: patterns },
    { clue: 'collocation', words: collocations },
    { clue: 'near-synonym', words: nearSynonyms },
  ]
  return kinds.filter(({ words }) => words.length > 0)
}

export function weakestInMix(learned: Learned): UseStanding | undefined {
  const kinds = kindsOf(learned)
  const standings = standingsByUse().filter(({ clue }) => kinds.some((kind) => kind.clue === clue))
  const [weakest] = standings
  return standings.length > 1 && weakest.right < weakest.total ? weakest : undefined
}

function askedToday() {
  return kept<string[]>(askedKey) ?? []
}

function askedName(clue: UseClue, wordId: number) {
  return `${clue} ${wordId}`
}

export function noteUseAsked(clue: UseClue, wordId: number) {
  keep(askedKey, [...new Set([...askedToday(), askedName(clue, wordId)])])
}

function drawn(learned: Learned): MixedUses {
  const weakest = weakestInMix(learned)?.clue
  const kinds = shuffled(kindsOf(learned)).toSorted((a, b) => Number(b.clue === weakest) - Number(a.clue === weakest))
  const asked = askedToday()
  const wasAsked = (clue: UseClue, { id }: StudiedWord) => Number(asked.includes(askedName(clue, id)))
  const pools = kinds.map(({ clue, words }) => ({ clue, words: shuffled(words).toSorted((a, b) => wasAsked(clue, a) - wasAsked(clue, b)) }))
  const shares = weakest ? weakestShares : evenShares
  const turns = [...pools.flatMap((pool, place) => Array<Kind>(shares[place]).fill(pool)), ...Array<Kind[]>(mixedSize).fill(pools).flat()]
  const chosen = new Map<number, { word: StudiedWord; clue: UseClue }>()
  for (const { clue, words } of turns) {
    const word = words.find(({ id }) => !chosen.has(id))
    if (word && chosen.size < mixedSize) chosen.set(word.id, { word, clue })
  }
  const picked = [...chosen.values()]
  return { words: picked.map(({ word }) => word), asks: Object.fromEntries(picked.map(({ word, clue }) => [word.id, clue])) }
}

export function canMixUses(learned: Learned) {
  const kinds = kindsOf(learned)
  return kinds.length > 1 && new Set(kinds.flatMap(({ words }) => words.map(({ id }) => id))).size >= mixedSize
}

export function mixedUses(learned: Learned, showsFinished = false): MixedUses {
  const started = practiceLeft(mixedUsesKey) > 0 || showsFinished ? wordIdsIn(mixedUsesKey) : []
  const every = new Map(kindsOf(learned).flatMap(({ words }) => words.map((word) => [word.id, word])))
  const words = started.flatMap((id) => every.get(id) ?? [])
  return words.length > 0 ? { words, asks: {} } : drawn(learned)
}

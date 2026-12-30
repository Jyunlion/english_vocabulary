import type { StudiedWord } from '@/features/book/api'
import { studyDay } from '@/lib/kept-today'
import { heardSentence } from './heard-sentence'
import { wordIdsIn } from './kept-practice'

export const missedUsesKey = 'missed-uses'

export type UseClue = 'preposition' | 'collocation' | 'word-form' | 'near-synonym' | 'heard-sentence'
export const useNames: Record<UseClue, string> = { 'word-form': '選詞性', preposition: '選介系詞', collocation: '選搭配', 'near-synonym': '意思相近的', 'heard-sentence': '聽句子' }
export type MissedUse = { wordId: number; clue: UseClue; on: string }

const mostKept = 60
const longAgo = ''

export function isUseClue(clue: string | null): clue is UseClue {
  return clue !== null && Object.hasOwn(useNames, clue)
}

function stored(): MissedUse[] {
  try {
    return JSON.parse(localStorage.getItem(missedUsesKey) ?? '[]') as MissedUse[]
  } catch {
    return []
  }
}

function store(uses: MissedUse[]) {
  try {
    localStorage.setItem(missedUsesKey, JSON.stringify(uses.slice(-mostKept)))
  } catch {
    return
  }
}

function isSame(wordId: number, clue: UseClue) {
  return (use: MissedUse) => use.wordId === wordId && use.clue === clue
}

export function replaceMissedUses(uses: MissedUse[]) {
  store(uses)
}

export function markMissedUse(wordId: number, clue: UseClue) {
  const uses = stored()
  const missed = { wordId, clue, on: studyDay() }
  const place = uses.findIndex(isSame(wordId, clue))
  store(place < 0 ? [...uses, missed] : uses.with(place, missed))
}

export function forgetMissedUse(wordId: number, clue: UseClue) {
  store(stored().filter((use) => !isSame(wordId, clue)(use)))
}

export function settleMissedUse(wordId: number, clue: UseClue) {
  const isSettled = missedBefore().some(isSame(wordId, clue))
  if (isSettled) forgetMissedUse(wordId, clue)
  return isSettled
}

export function restoreMissedUse(wordId: number, clue: UseClue) {
  store([{ wordId, clue, on: longAgo }, ...stored().filter((use) => !isSame(wordId, clue)(use))])
}

function missedBefore(day = studyDay()) {
  return stored().filter(({ on }) => on < day)
}

export function missedUseCount() {
  return new Set(missedBefore().map(({ wordId }) => wordId)).size
}

export function missedUseOf(word: StudiedWord): UseClue | null {
  return stored().find(({ wordId, clue }) => wordId === word.id && hasQuestion(word, clue))?.clue ?? null
}

export function missedKindsOf(word: StudiedWord) {
  return missedBefore().filter(({ wordId, clue }) => wordId === word.id && hasQuestion(word, clue)).map(({ clue }) => useNames[clue])
}

export function wordsMissedBefore(words: StudiedWord[]) {
  const started = wordIdsIn(missedUsesKey)
  const missed = [...missedBefore(), ...stored().filter(({ wordId }) => started.includes(wordId))]
  return words.filter((word) => missed.some(({ wordId, clue }) => wordId === word.id && hasQuestion(word, clue)))
}

function hasQuestion(word: StudiedWord, clue: UseClue) {
  const { pattern, collocation, wordForm, nearSynonym } = word
  return Boolean({ preposition: pattern, collocation, 'word-form': wordForm, 'near-synonym': nearSynonym?.text, 'heard-sentence': heardSentence(word) }[clue])
}

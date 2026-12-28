import type { UseClue } from './missed-uses'

const storageKey = 'use-sentences'

type Turns = Record<string, boolean>

function stored(): Turns {
  try {
    return JSON.parse(localStorage.getItem(storageKey) ?? '{}') as Turns
  } catch {
    return {}
  }
}

function store(turns: Turns) {
  try {
    localStorage.setItem(storageKey, JSON.stringify(turns))
  } catch {
    return
  }
}

function nameOf(clue: UseClue, wordId: number) {
  return `${clue} ${wordId}`
}

export function isSecondSentenceNext(clue: UseClue, wordId: number, usually: boolean) {
  return stored()[nameOf(clue, wordId)] ?? usually
}

export function noteSentenceAsked(clue: UseClue, wordId: number, wasSecond: boolean) {
  store({ ...stored(), [nameOf(clue, wordId)]: !wasSecond })
}

export function takeBackSentence(clue: UseClue, wordId: number) {
  noteSentenceAsked(clue, wordId, isSecondSentenceNext(clue, wordId, true))
}

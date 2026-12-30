import type { StudiedWord } from '@/features/book/api'
import type { Clue as CardClue } from '@/features/study/card'
import { keep, kept } from '@/lib/kept-today'
import type { UseClue } from './missed-uses'

export type SingleClue = CardClue | 'choice' | 'fill-in' | 'beyond' | UseClue
export type Clue = SingleClue | 'mixed' | 'missed-use' | 'mixed-use'
export type Step = { wordId: number; forgot: boolean; wasMissed: boolean; answerId?: string; use?: UseClue; isSettled?: boolean }

export type Practice = { clue: Clue | null; total: number; pending: StudiedWord[]; missed: number[]; skipped?: number[]; steps: Step[]; title?: string; scheduled?: boolean; isRepeat?: boolean; asks?: Record<number, UseClue>; helped?: number[] }
type Stored = Omit<Practice, 'clue' | 'pending'> & { clue: Clue; pending: number[] }
type AllStored = Record<string, Stored>

const storageKey = 'practices'
const doneKey = 'practices-done'
const clueKey = 'practice-clue'
const cluesOfSomeWords: Clue[] = ['preposition', 'collocation', 'word-form', 'heard-sentence']
const mostSteps = 10

export function readingPath(id: number | string) {
  return `/readings/${id}`
}

export function sectionPath(id: number | string) {
  return `/book/${id}`
}

export function listeningPath(words: string) {
  return `/listen/${words}`
}

export function relatedTermsPath(id: number | string) {
  return `${sectionPath(id)}/related`
}

export function answerPath(id: string) {
  return `/practice-answers/${id}`
}

function stored() {
  return kept<AllStored>(storageKey) ?? {}
}

export function keepPractice(chosen: string, { clue, pending, ...practice }: Practice) {
  if (!clue || (practice.steps.length === 0 && isFinished(stored()[chosen]))) return
  const others = Object.fromEntries(Object.entries(stored()).filter(([key]) => key !== chosen))
  const current = { ...practice, clue, pending: pending.map(({ id }) => id) }
  const isWorthKeeping = practice.steps.length > 0 && (pending.length > 0 || practice.missed.length > 0)
  keep(storageKey, isWorthKeeping ? { ...others, [chosen]: current } : others)
}

export function dropGoneWords(chosen: string, words: StudiedWord[]) {
  const { [chosen]: practice, ...others } = stored()
  if (!practice || isFinished(practice)) return
  const left = withoutGone(practice, words)
  const isGone = practice.pending.length > 0 && left.pending.length === 0
  keep(storageKey, isGone ? others : { ...others, [chosen]: left })
}

function withoutGone(practice: Stored, words: StudiedWord[]): Stored {
  const isHere = (id: number) => words.some((word) => word.id === id)
  const gone = new Set([...practice.pending, ...practice.missed].filter((id) => !isHere(id)))
  return { ...practice, total: practice.total - gone.size, pending: practice.pending.filter(isHere), missed: practice.missed.filter(isHere), ...(practice.helped && { helped: practice.helped.filter((id) => !gone.has(id)) }) }
}

export function wasPractised(chosen: string) {
  return stored()[chosen] !== undefined
}

export function forgetPractice(chosen: string) {
  keep(storageKey, Object.fromEntries(Object.entries(stored()).filter(([key]) => key !== chosen)))
}

export function markScheduled(chosen: string) {
  const practices = stored()
  if (practices[chosen]) keep(storageKey, { ...practices, [chosen]: { ...practices[chosen], scheduled: true } })
}

function isFinished(practice?: Stored) {
  return practice?.pending.length === 0
}

export function markDone(chosen: string) {
  keep(doneKey, [...new Set([...doneToday(), chosen])])
}

export function markNotDone(chosen: string) {
  keep(doneKey, doneToday().filter((done) => done !== chosen))
}

export function doneToday() {
  return kept<string[]>(doneKey) ?? []
}

export function practiceLeft(chosen: string) {
  return stored()[chosen]?.pending.length ?? 0
}

export function wordIdsIn(chosen: string) {
  const { pending = [], missed = [] } = stored()[chosen] ?? {}
  return [...new Set([...pending, ...missed])]
}

export function practicesToday() {
  return Object.entries(stored()).map(([chosen, { pending, missed, title, scheduled = false }]) => ({ chosen, left: pending.length, missed: missed.length, title, scheduled }))
}

export function keepClue(clue: Clue) {
  if (cluesOfSomeWords.includes(clue)) return
  try {
    localStorage.setItem(clueKey, clue)
  } catch {
    return
  }
}

function lastClue() {
  try {
    return localStorage.getItem(clueKey)
  } catch {
    return null
  }
}

export function lastClueFirst<Choice extends { clue: Clue }>(choices: Choice[]): Choice[] {
  return clueFirst(lastClue(), choices)
}

export function clueFirst<Choice extends { clue: Clue }>(first: string | null, choices: Choice[]): Choice[] {
  return [...choices.filter(({ clue }) => clue === first), ...choices.filter(({ clue }) => clue !== first)]
}

export function startPractice(words: StudiedWord[], clue: Clue | null = null): Practice {
  return { clue, total: words.length, pending: shuffled(words), missed: [], steps: [] }
}

export function resumePractice(chosen: string, words: StudiedWord[], showsFinished = false): Practice {
  const started = stored()[chosen]
  if (!started) return startPractice(words)
  const { pending: ids, ...practice } = withoutGone(started, words)
  const pending = ids.flatMap((id) => words.find((word) => word.id === id) ?? [])
  const isWanted = pending.length > 0 || (showsFinished && isFinished(started))
  if (!isWanted || !practice.clue) return { ...startPractice(words), asks: practice.asks }
  return { ...startPractice(words), ...practice, pending }
}

export function answer(practice: Practice, forgot: boolean, { isLastTry = false, ...details }: Pick<Step, 'answerId' | 'use' | 'isSettled'> & { isLastTry?: boolean } = {}): Practice {
  const [current, ...rest] = practice.pending
  const wasMissed = practice.missed.includes(current.id)
  return {
    ...practice,
    pending: forgot && !isLastTry ? [...rest, current] : rest,
    missed: forgot && !wasMissed ? [...practice.missed, current.id] : practice.missed,
    steps: [...practice.steps, { wordId: current.id, forgot, wasMissed, ...details }].slice(-mostSteps),
  }
}

export function withHelp(practice: Practice, wordId: number): Practice {
  return { ...practice, helped: [...new Set([...(practice.helped ?? []), wordId])] }
}

export function guessedWithHelp({ helped = [], missed }: Practice) {
  return helped.filter((id) => !missed.includes(id)).length
}

export function onlyThoseWith(material: (word: StudiedWord) => unknown, clue: SingleClue, practice: Practice): Practice {
  const pending = practice.pending.filter(material)
  const skipped = practice.pending.filter((word) => !material(word)).map(({ id }) => id)
  return { ...practice, clue, pending, skipped, total: practice.total - neverMissed(skipped, practice) }
}

export function withSkippedWords({ skipped = [], ...practice }: Practice, words: StudiedWord[]): Practice {
  const returning = words.filter(({ id }) => skipped.includes(id))
  return { ...practice, clue: null, pending: [...practice.pending, ...returning], total: practice.total + neverMissed(skipped, practice) }
}

function neverMissed(ids: number[], { missed }: Pick<Practice, 'missed'>) {
  return ids.filter((id) => !missed.includes(id)).length
}

export function undoAnswer(practice: Practice, words: StudiedWord[]): Practice {
  const step = practice.steps.at(-1)
  const word = words.find(({ id }) => id === step?.wordId)
  const steps = practice.steps.slice(0, -1)
  if (!step || !word) return { ...practice, steps }
  return {
    ...practice,
    steps,
    ...(practice.skipped && { skipped: practice.skipped.filter((id) => id !== word.id) }),
    pending: [word, ...practice.pending.filter(({ id }) => id !== word.id)],
    missed: step.forgot && !step.wasMissed ? practice.missed.filter((id) => id !== word.id) : practice.missed,
  }
}

export function shuffled<T>(items: T[]) {
  return items
    .map((item) => ({ item, order: Math.random() }))
    .sort((a, b) => a.order - b.order)
    .map(({ item }) => item)
}

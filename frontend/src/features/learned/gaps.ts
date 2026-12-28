import type { Gap, Paragraph } from '@/features/book/api'
import { keep, kept } from '@/lib/kept-today'
import { createUUID } from '@/lib/uuid'
import type { Piece } from './blank-filling'
import { emptyPlaces } from './blanks'
import { shuffled } from './kept-practice'

export type GapAttempt = { options: string[][]; answers: (string | null)[]; answerIds: string[]; checked: boolean; seconds?: number; isAgain?: boolean }

const storageKey = 'passage-gaps'

function stored() {
  return kept<Record<string, GapAttempt>>(storageKey) ?? {}
}

export function keptGaps(readingId: number, gaps: Gap[]): GapAttempt | null {
  const attempt = stored()[readingId]
  const isSame = attempt?.options.length === gaps.length && gaps.every((gap, index) => sameOptions(attempt.options[index], choicesOf(gap)))
  return isSame ? attempt : null
}

export function startedGaps() {
  return Object.entries(stored()).flatMap(([readingId, { answers, checked, isAgain }]) => {
    const left = emptyPlaces(answers).length
    return !isAgain && !checked && left < answers.length ? [{ readingId: Number(readingId), left }] : []
  })
}

export function keepGaps(readingId: number, attempt: GapAttempt) {
  keep(storageKey, { ...stored(), [readingId]: attempt })
}

export function startGaps(gaps: Gap[]): GapAttempt {
  return { options: gaps.map((gap) => shuffled(choicesOf(gap))), answers: gaps.map(() => null), answerIds: gaps.map(() => createUUID()), checked: false }
}

export function fillGap(attempt: GapAttempt, gap: number, form: string | null): GapAttempt {
  return { ...attempt, answers: attempt.answers.with(gap, form) }
}

export function piecesOf(paragraphs: Paragraph[], gaps: Gap[]): Piece[][] {
  return paragraphs.map(({ text }, index) => {
    const pieces: Piece[] = []
    let rest = text
    gaps.forEach(({ paragraph, answer }, blank) => {
      if (paragraph !== index + 1) return
      const start = placeOf(rest, answer)
      if (start > 0) pieces.push({ text: rest.slice(0, start) })
      pieces.push({ text: answer, blank })
      rest = rest.slice(start + answer.length)
    })
    return rest ? [...pieces, { text: rest }] : pieces
  })
}

function placeOf(text: string, answer: string) {
  const escaped = answer.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  return text.search(new RegExp(`(?<![\\p{L}\\p{N}'’-])${escaped}(?![\\p{L}\\p{N}'’-])`, 'u'))
}

function choicesOf({ answer, distractors }: Gap) {
  return [answer, ...distractors]
}

function sameOptions(some: string[], others: string[]) {
  return some.length === others.length && others.every((option) => some.includes(option))
}

import type { Question } from '@/features/book/api'
import { keep, kept } from '@/lib/kept-today'
import { shuffled } from './kept-practice'

type Answer = { option: number; answerId: string }
export type Attempt = { orders: number[][]; answers: Answer[]; current: number; seconds?: number; isAgain?: boolean; isByEar?: boolean }
type AllAttempts = Record<string, Attempt>

const storageKey = 'reading-questions'
const answerOption = 0

function stored() {
  return kept<AllAttempts>(storageKey) ?? {}
}

export function keptAttempt(readingId: number, questionCount: number): Attempt | null {
  const attempt = stored()[readingId]
  return attempt?.orders.length === questionCount ? attempt : null
}

export function startedQuestions() {
  return Object.entries(stored()).flatMap(([readingId, { orders, answers, isAgain }]) => {
    const left = orders.length - answers.length
    return !isAgain && answers.length > 0 && left > 0 ? [{ readingId: Number(readingId), left }] : []
  })
}

export function isAnswering(readingId: number) {
  return startedQuestions().some((quiz) => quiz.readingId === readingId)
}

export function keepAttempt(readingId: number, attempt: Attempt) {
  keep(storageKey, { ...stored(), [readingId]: attempt })
}

export function startAttempt(questions: Question[]): Attempt {
  return { orders: questions.map(({ distractors }) => shuffled([answerOption, ...distractors.map((_, index) => index + 1)])), answers: [], current: 0 }
}

export function optionsOf({ answer, distractors }: Question, order: number[]) {
  const texts = [answer, ...distractors]
  return order.map((option) => ({ option, text: texts[option], isAnswer: option === answerOption }))
}

export function isAnswerOption(option: number) {
  return option === answerOption
}

export function pick(attempt: Attempt, option: number, answerId: string): Attempt {
  return { ...attempt, answers: [...attempt.answers, { option, answerId }] }
}

export function moveOn(attempt: Attempt): Attempt {
  return { ...attempt, current: attempt.answers.length }
}

export function undoPick(attempt: Attempt): Attempt {
  const answers = attempt.answers.slice(0, -1)
  return { ...attempt, answers, current: answers.length }
}

export function missedQuestions(attempt: Attempt, questions: Question[]) {
  return questions.flatMap((question, index) => {
    const option = attempt.answers[index]?.option
    return option === answerOption ? [] : [{ question, chosen: option === undefined ? undefined : question.distractors[option - 1] }]
  })
}

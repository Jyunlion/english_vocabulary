import type { StudiedWord } from '@/features/book/api'
import type { Option, Word } from '@/lib/book'
import { keep, kept } from '@/lib/kept-today'
import { createUUID } from '@/lib/uuid'
import { shuffled } from './kept-practice'
import { fillIn, withMeaningOptions } from './meaning-options'

export const examSize = 20
const mostFillIns = examSize / 2
const daysBetweenOffers = 7
const dayMs = 24 * 60 * 60 * 1000
const storageKey = 'exam'

export type Question = { wordId: number; headword: string; meaning: string; sentence: NonNullable<Word['newSentence']> | null; options: Option[] }
export type Exam = { id: string; questions: Question[]; answers: (string | null)[]; position: number; hasSeenAll: boolean; submitted: boolean; scheduled: boolean; learnedCount?: number }
export type ExamResult = { id: string; date: string; correct: number; total: number }

export function keptExam() {
  return kept<Exam>(storageKey)
}

export function keepExam(exam: Exam) {
  keep(storageKey, exam)
}

export function learnedOnce(words: StudiedWord[]) {
  const learned = words.filter(({ status }) => status !== 'new')
  return [...new Map(learned.map((word) => [word.headword.toLowerCase(), word])).values()]
}

export function drawQuestions(words: StudiedWord[], askedBefore: number[] = []): Question[] {
  const learned = learnedOnce(words)
  const drawn = shuffled(learned).toSorted((a, b) => Number(askedBefore.includes(a.id)) - Number(askedBefore.includes(b.id)))
  const questions: Question[] = []
  let fillIns = 0
  for (const word of drawn) {
    if (questions.length === examSize) break
    const asked = [learned, words].map((pool) => withMeaningOptions([word], pool)[0]).find(({ options }) => options)
    if (!asked?.options) continue
    const sentence = fillIns < mostFillIns ? (fillIn(asked) ?? null) : null
    if (sentence) fillIns += 1
    const meaning = [...new Set(word.senses.map((sense) => sense.meaning))].join('；')
    questions.push({ wordId: word.id, headword: word.headword, meaning, sentence, options: shuffled(asked.options) })
  }
  return shuffled(questions)
}

export function startExam(questions: Question[], learnedCount?: number): Exam {
  return { learnedCount, id: createUUID(), questions, answers: questions.map(() => null), position: 0, hasSeenAll: false, submitted: false, scheduled: false }
}

export function choose(exam: Exam, term: string): Exam {
  return { ...exam, answers: exam.answers.map((answer, index) => (index === exam.position ? term : answer)) }
}

export function goTo(exam: Exam, position: number): Exam {
  return { ...exam, position, hasSeenAll: exam.hasSeenAll || position === exam.questions.length }
}

export function nextPosition(exam: Exam) {
  if (!exam.hasSeenAll) return exam.position + 1
  return unansweredIn(exam).find((position) => position > exam.position) ?? exam.questions.length
}

export function unansweredIn({ answers }: Exam) {
  return answers.flatMap((answer, index) => (answer === null ? [index] : []))
}

export function marked({ questions, answers }: Exam) {
  return questions.map((question, index) => ({
    ...question,
    chosen: question.options.find(({ term }) => term === answers[index]) ?? null,
    isRight: answers[index] === question.headword,
  }))
}

export function rememberedAbout(correct: number, { questions, learnedCount = 0 }: Exam) {
  return learnedCount > questions.length ? Math.round((correct / questions.length) * learnedCount / 10) * 10 : 0
}

export function missedWordIds(exam: Exam | null) {
  return exam?.submitted ? marked(exam).flatMap(({ isRight, wordId }) => (isRight ? [] : [wordId])) : []
}

export function gainOverLast([latest, before]: ExamResult[]) {
  if (!latest || !before || latest.total !== before.total || latest.correct < before.correct) return null
  return latest.correct - before.correct
}

export function isExamDue(results: ExamResult[], today: string) {
  const last = results.at(0)
  return !last || Date.parse(today) - Date.parse(last.date) >= daysBetweenOffers * dayMs
}

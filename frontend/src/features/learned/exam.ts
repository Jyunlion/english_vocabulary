import type { StudiedWord } from '@/features/book/api'
import { allMeanings, type Option, type Word } from '@/lib/book'
import { keep, kept } from '@/lib/kept-today'
import { createUUID } from '@/lib/uuid'
import type { Moment } from './day-label'
import { shuffled } from './kept-practice'
import { fillIn, withMeaningOptions } from './meaning-options'

export const examSize = 20
const mostFillIns = examSize / 2
const daysBetweenOffers = 7
const dayMs = 24 * 60 * 60 * 1000
const storageKey = 'exam'

export type Question = { wordId: number; headword: string; meaning: string; sentence: NonNullable<Word['newSentence']> | null; options: Option[]; isFirstTomorrow?: boolean }
export type Exam = { id: string; questions: Question[]; answers: (string | null)[]; position: number; hasSeenAll: boolean; submitted: boolean; scheduled: boolean; learnedCount?: number; firmCount?: number }
export type ExamResult = { id: string; date: string; submittedAt?: string; correct: number; total: number }

export function momentOf({ date, submittedAt }: ExamResult): Moment {
  return { date, at: submittedAt ? new Date(submittedAt) : undefined }
}

export const startsAnew = { startsAnew: true }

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
    const asked = withOptionsAmong(word, learned) ?? withOptionsAmong(word, words)
    if (!asked?.options) continue
    const sentence = fillIns < mostFillIns ? (fillIn(asked) ?? null) : null
    if (sentence) fillIns += 1
    const meaning = allMeanings(word.senses)
    questions.push({ wordId: word.id, headword: word.headword, meaning, sentence, options: shuffled(asked.options), isFirstTomorrow: word.firstTomorrow })
  }
  return shuffled(questions)
}

function withOptionsAmong(word: StudiedWord, pool: StudiedWord[]) {
  const [asked] = withMeaningOptions([word], pool)
  return asked.options ? asked : null
}

export function startExam(questions: Question[], learnedCount?: number, firmCount?: number): Exam {
  return { learnedCount, firmCount, id: createUUID(), questions, answers: questions.map(() => null), position: 0, hasSeenAll: false, submitted: false, scheduled: false }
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

const fewestForTens = 200

export function learnedIn(words: Pick<StudiedWord, 'status'>[]) {
  return words.filter(({ status }) => status !== 'new').length
}

export function rememberedBetween(correct: number, { questions, learnedCount = 0 }: Exam) {
  const total = questions.length
  if (learnedCount <= total) return null
  const share = correct / total
  const error = Math.sqrt((share * (1 - share)) / total)
  const step = learnedCount < fewestForTens ? 5 : 10
  const words = (part: number) => Math.round((Math.min(1, Math.max(0, part)) * learnedCount) / step) * step
  const highest = Math.floor((learnedCount - (total - correct)) / step) * step
  const [fewest, most] = [words(share - error), Math.min(highest, words(share + error))]
  return fewest > 0 && fewest < most ? { fewest, most } : null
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

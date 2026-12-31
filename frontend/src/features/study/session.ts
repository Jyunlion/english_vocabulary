import type { Section, Word } from '@/lib/book'

export type Rating = 'forgot' | 'recalled' | 'easy'
export type NextReview = { recalled: number; easy: number }
export type Introduction = { translation: string; wordCount: number }
export type QueueItem = { mode: 'learn' | 'review'; word: Word; section: Section; next: NextReview | null; introduction?: Introduction | null; learnedOnPage?: number; missedToday?: number; daysForgotten?: number; confirmsKnown?: boolean; awaiting?: string; postponed?: boolean; seen?: 'earlier' | 'today' }

export type Queue = { date: string; items: QueueItem[]; learnedToday: number; recalledToday: number; spare: QueueItem[]; knownToday: number; metBeforeToday?: number }
export type Session = { pending: QueueItem[]; learned: number; recalled: number; spare: QueueItem[]; known: number; metBefore?: number; doneBefore?: number; learnedInARow?: number }

export function startSession({ items, learnedToday, recalledToday, spare, knownToday, metBeforeToday = 0 }: Queue): Session {
  return { pending: items, learned: learnedToday, metBefore: metBeforeToday, recalled: recalledToday, spare, known: knownToday, learnedInARow: 0 }
}

export function onNewDay(session: Session): Session {
  return { ...session, pending: session.pending.map(asOfNewDay), learned: 0, metBefore: 0, recalled: 0, known: 0, doneBefore: doneIn(session) }
}

function asOfNewDay(item: QueueItem): QueueItem {
  return { ...item, missedToday: 0, seen: item.seen && 'earlier' }
}

function doneIn({ learned, recalled, known, doneBefore = 0 }: Session) {
  return learned + recalled + known + doneBefore
}

export function continueFrom(session: Session, left: QueueItem | undefined): Session {
  const current = session.pending.find(({ word, mode }) => word.id === left?.word.id && mode === left.mode)
  return current ? { ...session, pending: [current, ...session.pending.filter((item) => item !== current)] } : session
}

const mostNewInARow = 5
const recallsBetween = 3
const fewestNewWorthABreak = 3

export function afterLearning(session: Session): Session {
  const [current, ...rest] = session.pending
  const learnedInARow = (session.learnedInARow ?? 0) + 1
  const needsBreak = learnedInARow >= mostNewInARow && rest.slice(0, fewestNewWorthABreak).filter(({ mode }) => mode === 'learn').length === fewestNewWorthABreak
  return {
    ...session,
    pending: [...(needsBreak ? withRecallsFirst(rest) : rest), { ...current, mode: 'review', seen: 'today' }],
    learned: session.learned + 1,
    learnedInARow,
  }
}

function withRecallsFirst(pending: QueueItem[]) {
  const recalls = pending.filter(({ mode }) => mode === 'review').slice(0, recallsBetween)
  return [...recalls, ...pending.filter((item) => !recalls.includes(item))]
}

export function afterKnown(session: Session): Session {
  return { ...withReplacement(session), known: session.known + 1 }
}

export function afterPostponed(session: Session): Session {
  const { introduction, section } = session.pending[0]
  const next = withReplacement(session)
  return introduction ? { ...next, pending: next.pending.map((item, index) => (index === firstNewIn(section.id, next.pending) ? { ...item, introduction } : item)) } : next
}

function firstNewIn(sectionId: number, pending: QueueItem[]) {
  return pending.findIndex(({ mode, section }) => mode === 'learn' && section.id === sectionId)
}

function undoPostponed(session: Session, step: Step): Session {
  const next = withoutReplacement(session, step)
  const { introduction, section } = step.item
  const [item, ...rest] = next.pending
  return introduction ? { ...next, pending: [item, ...rest.map((other, index) => (index === firstNewIn(section.id, rest) ? { ...other, introduction: null } : other))] } : next
}

function withReplacement(session: Session): Session {
  const rest = session.pending.slice(1)
  const [replacement, ...spare] = session.spare
  const afterNewWords = rest.findLastIndex(({ mode }) => mode === 'learn') + 1
  return {
    ...session,
    pending: replacement ? rest.toSpliced(afterNewWords, 0, replacement) : rest,
    spare,
  }
}

export function replacementFor(session: Session) {
  return session.spare[0]?.word.id
}

function isMetBefore({ seen, learnedOnPage = 0 }: QueueItem) {
  return seen === 'earlier' || learnedOnPage > 0
}

export function newWordsIn({ learned, metBefore = 0 }: Pick<Session, 'learned' | 'metBefore'>) {
  return learned + metBefore
}

export function afterRating(before: Session, rating: Rating, reviewPath: string): Session {
  const [{ seen: _, ...current }, ...rest] = before.pending
  const session = { ...before, learnedInARow: 0, metBefore: (before.metBefore ?? 0) + Number(isMetBefore(before.pending[0])) }
  if (current.learnedOnPage) return afterRating({ ...session, pending: [{ ...current, learnedOnPage: 0 }, ...rest] }, rating, reviewPath)
  if (rating === 'forgot' && isLastTry(current)) return { ...session, pending: rest }
  if (rating === 'forgot') return { ...session, pending: [...rest, { ...current, next: null, introduction: null, learnedOnPage: 0, confirmsKnown: false, missedToday: (current.missedToday ?? 0) + 1, awaiting: reviewPath }] }
  return { ...session, pending: rest, recalled: session.recalled + 1 }
}

const missesPerDay = 3

export function isLastTry({ missedToday = 0 }: QueueItem) {
  return missedToday + 1 >= missesPerDay
}

const mostSteps = 10

export type Step = { item: QueueItem; rating: Rating | null; reviewPath: string | null; replacedBy?: number; isPostponed?: boolean }

export function addStep(steps: Step[], step: Step) {
  return [...steps, step].slice(-mostSteps)
}

export function undoStep(session: Session, step: Step): Session {
  const { item, rating, isPostponed } = step
  if (isPostponed) return undoPostponed(session, step)
  if (item.mode === 'learn' && rating === 'easy') return { ...withoutReplacement(session, step), known: session.known - 1 }
  const isRecalled = rating === 'recalled' || rating === 'easy'
  return {
    ...session,
    pending: [item, ...session.pending.filter(({ word }) => word.id !== item.word.id)],
    learned: session.learned - (item.mode === 'learn' ? 1 : 0),
    learnedInARow: Math.max((session.learnedInARow ?? 0) - 1, 0),
    metBefore: (session.metBefore ?? 0) - Number(rating !== null && isMetBefore(item)),
    recalled: session.recalled - (isRecalled ? 1 : 0),
  }
}

function withoutReplacement(session: Session, { item, replacedBy }: Step): Session {
  const replacement = session.pending.find(({ word }) => word.id === replacedBy)
  return {
    ...session,
    pending: [item, ...session.pending.filter((pending) => pending !== replacement)],
    spare: replacement ? [replacement, ...session.spare] : session.spare,
  }
}

export function withNextReview(session: Session, reviewPath: string, next: NextReview): Session {
  return { ...session, pending: session.pending.map((item) => answered(item, reviewPath, next)) }
}

export function answered(item: QueueItem, reviewPath: string, next: NextReview): QueueItem {
  return item.awaiting === reviewPath ? { ...item, next, awaiting: undefined } : item
}

function monthsOf(days: number) {
  return Math.round(days / 30)
}

export function returnsIn(rating: Rating, next: NextReview | null, lastTry = false) {
  if (rating === 'forgot') return lastTry ? '明天再來' : '今天再來'
  if (!next) return null
  const days = next[rating]
  const looksTheSame = next.easy !== next.recalled && monthsOf(next.easy) === monthsOf(next.recalled)
  if (days === 1) return '明天再來'
  if (days < 60 || looksTheSame) return `${days} 天後`
  return `約 ${monthsOf(days)} 個月後`
}

export function stepsLeft(session: Session) {
  return session.pending.reduce((sum, item) => sum + (item.mode === 'learn' ? 2 : 1), 0)
}

export function wordsPending(session: Session) {
  return new Set(session.pending.map(({ word }) => word.id)).size
}

export function placeAmongNew(session: Session) {
  const done = newWordsIn(session)
  return { place: done + 1, total: done + session.pending.filter((item) => item.mode === 'learn' || isMetBefore(item)).length }
}

export function progress(session: Session) {
  const done = doneIn(session)
  const total = done + stepsLeft(session)
  return total === 0 ? 1 : done / total
}

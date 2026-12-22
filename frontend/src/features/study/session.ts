import type { Section, Word } from '@/lib/book'

export type Rating = 'forgot' | 'recalled' | 'easy'
export type NextReview = { recalled: number; easy: number }
export type Introduction = { translation: string; wordCount: number }
export type QueueItem = { mode: 'learn' | 'review'; word: Word; section: Section; next: NextReview | null; introduction?: Introduction | null; learnedOnPage?: number; missedToday?: number; awaiting?: string }

export type Queue = { date: string; items: QueueItem[]; learnedToday: number; recalledToday: number }
export type Session = { pending: QueueItem[]; learned: number; recalled: number }

export function startSession({ items, learnedToday, recalledToday }: Queue): Session {
  return { pending: items, learned: learnedToday, recalled: recalledToday }
}

export function afterLearning(session: Session): Session {
  const [current, ...rest] = session.pending
  return {
    ...session,
    pending: [...rest, { ...current, mode: 'review' }],
    learned: session.learned + 1,
  }
}

export function afterKnown(session: Session): Session {
  return { pending: session.pending.slice(1), learned: session.learned + 1, recalled: session.recalled + 1 }
}

export function afterRating(session: Session, rating: Rating, reviewPath: string): Session {
  const [current, ...rest] = session.pending
  if (rating === 'forgot' && isLastTry(current)) return { ...session, pending: rest }
  if (rating === 'forgot') return { ...session, pending: [...rest, { ...current, next: null, introduction: null, learnedOnPage: 0, missedToday: (current.missedToday ?? 0) + 1, awaiting: reviewPath }] }
  return { ...session, pending: rest, recalled: session.recalled + 1 }
}

const missesPerDay = 3

export function isLastTry({ missedToday = 0 }: QueueItem) {
  return missedToday + 1 >= missesPerDay
}

const mostSteps = 10

export type Step = { item: QueueItem; rating: Rating | null; reviewPath: string | null }

export function addStep(steps: Step[], step: Step) {
  return [...steps, step].slice(-mostSteps)
}

export function undoStep(session: Session, { item, rating }: Step): Session {
  const isRecalled = rating === 'recalled' || rating === 'easy'
  return {
    pending: [item, ...session.pending.filter(({ word }) => word.id !== item.word.id)],
    learned: session.learned - (item.mode === 'learn' ? 1 : 0),
    recalled: session.recalled - (isRecalled ? 1 : 0),
  }
}

export function withNextReview(session: Session, reviewPath: string, next: NextReview): Session {
  return { ...session, pending: session.pending.map((item) => answered(item, reviewPath, next)) }
}

export function answered(item: QueueItem, reviewPath: string, next: NextReview): QueueItem {
  return item.awaiting === reviewPath ? { ...item, next, awaiting: undefined } : item
}

export function returnsIn(rating: Rating, next: NextReview | null, lastTry = false) {
  if (rating === 'forgot') return lastTry ? '明天再來' : '今天再來'
  if (!next) return null
  const days = next[rating]
  if (days < 60) return `${days} 天後`
  return `約 ${Math.round(days / 30)} 個月後`
}

export function stepsLeft(session: Session) {
  return session.pending.reduce((sum, item) => sum + (item.mode === 'learn' ? 2 : 1), 0)
}

export function progress(session: Session) {
  const done = session.learned + session.recalled
  const total = done + stepsLeft(session)
  return total === 0 ? 1 : done / total
}

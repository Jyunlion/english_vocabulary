import type { Section, Word } from '@/lib/book'

export type Rating = 'forgot' | 'recalled' | 'easy'
export type NextReview = { recalled: number; easy: number }
export type QueueItem = { mode: 'learn' | 'review'; word: Word; section: Section; next: NextReview }

export type Queue = { items: QueueItem[]; learnedToday: number; recalledToday: number }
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

export function afterRating(session: Session, rating: Rating, next: NextReview): Session {
  const [current, ...rest] = session.pending
  if (rating === 'forgot') return { ...session, pending: [...rest, { ...current, next }] }
  return { ...session, pending: rest, recalled: session.recalled + 1 }
}

export function returnsIn(rating: Rating, next: NextReview) {
  const days = rating === 'forgot' ? 0 : next[rating]
  if (days === 0) return '今天再來'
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

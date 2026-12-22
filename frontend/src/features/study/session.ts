import type { Section, Word } from '@/lib/book'

export type QueueItem = { mode: 'learn' | 'review'; word: Word; section: Section }
export type Rating = 'forgot' | 'recalled' | 'easy'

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

export function afterRating(session: Session, rating: Rating): Session {
  const [current, ...rest] = session.pending
  if (rating === 'forgot') return { ...session, pending: [...rest, current] }
  return { ...session, pending: rest, recalled: session.recalled + 1 }
}

export function stepsLeft(session: Session) {
  return session.pending.reduce((sum, item) => sum + (item.mode === 'learn' ? 2 : 1), 0)
}

export function progress(session: Session) {
  const done = session.learned + session.recalled
  const total = done + stepsLeft(session)
  return total === 0 ? 1 : done / total
}

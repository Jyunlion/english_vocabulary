import type { Section, Word } from '@/lib/book'

export type QueueItem = { mode: 'learn' | 'review'; word: Word; section: Section }
export type Rating = 'forgot' | 'recalled' | 'easy'

export type Session = { pending: QueueItem[]; done: number; learned: number; recalled: number }

export function startSession(items: QueueItem[]): Session {
  return { pending: items, done: 0, learned: 0, recalled: 0 }
}

export function afterLearning(session: Session): Session {
  const [current, ...rest] = session.pending
  return {
    ...session,
    pending: [...rest, { ...current, mode: 'review' }],
    done: session.done + 1,
    learned: session.learned + 1,
  }
}

export function afterRating(session: Session, rating: Rating): Session {
  const [current, ...rest] = session.pending
  if (rating === 'forgot') return { ...session, pending: [...rest, current] }
  return { ...session, pending: rest, done: session.done + 1, recalled: session.recalled + 1 }
}

export function progress(session: Session) {
  const upcoming = session.pending.reduce((sum, item) => sum + (item.mode === 'learn' ? 2 : 1), 0)
  const total = session.done + upcoming
  return total === 0 ? 1 : session.done / total
}

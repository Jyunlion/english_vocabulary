import { stepsLeft, type Session } from '@/features/study/session'
import type { Summary } from '@/lib/summary'
import type { RoundNow } from './round-hero'

export function roundIn(session: Session, summary?: Summary | null): RoundNow {
  const newWords = session.pending.filter(({ mode }) => mode === 'learn').length
  const asked = session.pending.length - newWords
  const learnedSince = summary ? Math.max(0, session.learned - (summary.introducedToday - summary.knownToday)) : 0
  const toRecall = summary ? Math.min(asked, summary.toRecall + learnedSince) : 0
  return { reviews: asked - toRecall, newWords, toRecall, steps: stepsLeft(session), done: session.learned + session.recalled + session.known }
}

import { stepsLeft, type Session } from '@/features/study/session'
import type { RoundNow } from './round-hero'

export function roundIn(session: Session): RoundNow {
  const newWords = session.pending.filter(({ mode, learnedOnPage = 0 }) => mode === 'learn' || learnedOnPage > 0).length
  const toRecall = session.pending.filter(({ seen }) => seen).length
  return { reviews: session.pending.length - newWords - toRecall, newWords, toRecall, steps: stepsLeft(session), done: session.learned + session.recalled + session.known }
}

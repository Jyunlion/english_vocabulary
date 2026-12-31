import { forget, keep, kept, studyDay } from '@/lib/kept-today'

export type ReviewStyle = 'word' | 'sentence' | 'mixed'
export type ReviewPrompt = 'word' | 'sentence' | 'sound'

type Asked = { word: { id: number; audio: unknown }; next: { recalled: number } | null }

const storageKey = 'review-with-sentences'
const quietKey = 'quiet-today'
const heardKey = 'heard-today'
const stored: Record<ReviewStyle, string> = { word: 'off', sentence: 'on', mixed: 'mixed' }
const prompts: ReviewPrompt[] = ['sound', 'word', 'sound', 'sentence']
const familiarDays = 7
const dayMs = 24 * 60 * 60 * 1000

export function reviewStyle(): ReviewStyle {
  try {
    const saved = localStorage.getItem(storageKey)
    return saved === stored.word ? 'word' : saved === stored.sentence ? 'sentence' : 'mixed'
  } catch {
    return 'mixed'
  }
}

export function setReviewStyle(style: ReviewStyle) {
  forget(quietKey)
  try {
    localStorage.setItem(storageKey, stored[style])
  } catch {
    return
  }
}

export function keepTodayQuiet() {
  keep(quietKey, true)
}

export function isTodayQuiet() {
  return kept<boolean>(quietKey) === true
}

export function keepHeardToday() {
  keep(heardKey, true)
}

export function hasHeardToday() {
  return kept<boolean>(heardKey) === true
}

export function promptFor({ word, next }: Asked, style: ReviewStyle, { isQuiet = false, day = studyDay() } = {}): ReviewPrompt {
  if (style !== 'mixed') return style
  if (!next || next.recalled < familiarDays) return 'word'
  const prompt = prompts[(word.id + Date.parse(day) / dayMs) % prompts.length]
  return prompt === 'sound' && (isQuiet || !word.audio) ? 'sentence' : prompt
}

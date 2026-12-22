import { useQuery } from '@tanstack/react-query'
import { api } from '@/lib/api'

export type Summary = {
  date: string
  reviewsDue: number
  reviewsInRound: number
  newInRound: number
  toRecall: number
  newWordsPaused: boolean
  introducedToday: number
  reviewedToday: number
  dueTomorrow: number
  newPerDay: number
  streak: number
  days: { date: string; active: boolean }[]
  wordCount: number
  learnedCount: number
  notIntroduced: number
}

export function useSummary() {
  return useQuery({ queryKey: ['summary'], queryFn: () => api<Summary>('/summary') })
}

export function canLearnMore(summary: Summary) {
  return inRound(summary) === 0 && !summary.newWordsPaused && summary.notIntroduced > 0
}

export function inRound(summary: Summary) {
  return summary.reviewsInRound + summary.newInRound + summary.toRecall
}

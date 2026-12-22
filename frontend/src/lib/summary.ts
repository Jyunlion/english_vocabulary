import { useQuery } from '@tanstack/react-query'
import { api } from '@/lib/api'
import { savedFirst } from '@/lib/outbox'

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
  learnedThroughPage: number
  backupOverdue: boolean
}

export function useSummary() {
  return useQuery({
    queryKey: ['summary'],
    queryFn: () => savedFirst(() => api<Summary>('/summary')),
    networkMode: 'offlineFirst',
  })
}

export function canLearnMore(summary: Summary) {
  return inRound(summary) === 0 && !summary.newWordsPaused && summary.notIntroduced > 0
}

export function finishEstimate({ date, newPerDay, newInRound, notIntroduced }: Summary) {
  if (newPerDay === 0 || notIntroduced === 0) return null
  const daysAfterToday = Math.ceil((notIntroduced - newInRound) / newPerDay)
  const finish = new Date(`${date}T00:00:00Z`)
  finish.setUTCDate(finish.getUTCDate() + daysAfterToday)
  const day = finish.getUTCDate()
  const third = day <= 10 ? '上旬' : day <= 20 ? '中旬' : '下旬'
  return `${finish.getUTCFullYear()} 年 ${finish.getUTCMonth() + 1} 月${third}`
}

export function isExtra({ newInRound, introducedToday, newPerDay, reviewsInRound, toRecall }: Summary) {
  return newInRound > 0 && introducedToday >= Math.max(newPerDay, 1) && reviewsInRound + toRecall === 0
}

export function stepsInRound({ reviewsInRound, newInRound, toRecall }: Summary) {
  return reviewsInRound + newInRound * 2 + toRecall
}

export function inRound(summary: Summary) {
  return summary.reviewsInRound + summary.newInRound + summary.toRecall
}

import { useQuery } from '@tanstack/react-query'
import { api } from '@/lib/api'
import { savedFirst } from '@/lib/outbox'

export type Summary = {
  date: string
  reviewsDue: number
  reviewsInRound: number
  roundFinished: boolean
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
  sectionsFinished: string[]
  startedOn: string
  activeDayCount: number
  firmCount: number
  forgottenCount: number
}

export function useSummary() {
  return useQuery({
    queryKey: ['summary'],
    queryFn: () => savedFirst(() => api<Summary>('/summary')),
    networkMode: 'offlineFirst',
  })
}

export function hasFinishedBook({ wordCount, learnedCount }: Summary) {
  return wordCount > 0 && learnedCount === wordCount
}

export function describeJourney({ startedOn, activeDayCount, wordCount, firmCount }: Summary) {
  const [year, month, day] = startedOn.split('-').map(Number)
  const firm = firmCount > 0 ? `，其中 ${firmCount} 個已經記牢` : ''
  return `從 ${year} 年 ${month} 月 ${day} 日開始，來學了 ${activeDayCount} 天，${wordCount} 個單字都學過了${firm}。`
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

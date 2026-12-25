import { finishDate, type Summary } from '@/lib/summary'

const msPerDay = 86_400_000
const fewestDaysForPace = 14

export const everyDay = 7

export function recentDaysPerWeek({ activeLately, latelyDays }: Pick<Summary, 'activeLately' | 'latelyDays'>) {
  if (latelyDays < fewestDaysForPace || activeLately === 0) return null
  return Math.max(1, Math.round((activeLately / latelyDays) * everyDay))
}

export type Option = { count: number; days: number; learnedByTarget?: number }
export type FinishOptions = { newPerDay: Option[]; reviewsPerRound: Option[] }

export type Change = { newPerDay: number } | { reviewsPerRound: number }

export function describeTarget({ newPerDay, reviewsPerRound }: FinishOptions, summary: Pick<Summary, 'date' | 'newPerDay' | 'wordCount'>, target: string): { text: string; change?: Change } {
  const day = shortDate(target)
  const finishesInTime = ({ days }: Option) => days > 0 && days < daysUntil(summary.date, target)
  const now = newPerDay.find(({ count }) => count === summary.newPerDay)
  if (now && finishesInTime(now)) return { text: `照現在的個數，${day} 前學得完整本。` }
  const left = now?.learnedByTarget === undefined ? '' : `照現在的個數，${day} 前大約學過 ${now.learnedByTarget} 個，還差 ${summary.wordCount - now.learnedByTarget} 個。`
  const moreWords = newPerDay.find(finishesInTime)
  if (moreWords) return { text: `${left}每天新單字改成 ${moreWords.count} 個就學得完整本。`, change: { newPerDay: moreWords.count } }
  const moreReviews = reviewsPerRound.find(finishesInTime)
  if (moreReviews) return { text: `${left}每輪複習改成 ${moreReviews.count} 個就學得完整本。`, change: { reviewsPerRound: moreReviews.count } }
  const possible = [...newPerDay, ...reviewsPerRound].map(({ days }) => days).filter((days) => days > 0)
  const fewestDays = Math.min(...possible)
  if (fewestDays === daysUntil(summary.date, target)) return { text: `${left}只調其中一個個數，最早也要到 ${day} 當天才學完。` }
  const soonest = describeFinish(summary.date, fewestDays, daysUntil(summary.date, target))
  return { text: `${left}只調其中一個個數，${day} 前還學不完整本${soonest === '三年以上' ? '' : `，最早大約 ${soonest}學完`}。` }
}

const fewDaysLate = 45

function describeFinish(date: string, days: number, daysToTarget: number) {
  if (days - daysToTarget > fewDaysLate) return finishDate(date, days)
  const day = new Date(Date.parse(date) + days * msPerDay).toISOString().slice(0, 10)
  return `${shortDate(day)} `
}

export function shortDate(day: string) {
  return `${Number(day.slice(5, 7))}/${Number(day.slice(8))}`
}

export function daysUntil(date: string, target: string) {
  return (Date.parse(target) - Date.parse(date)) / msPerDay
}

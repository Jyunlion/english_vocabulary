import { describePlan, everyDay, finishDate, type Summary } from '@/lib/summary'

const msPerDay = 86_400_000
const fewestDaysForPace = 14

type Attendance = Pick<Summary, 'activeLately' | 'latelyDays'>

export function exactDaysPerWeek({ activeLately, latelyDays }: Attendance) {
  if (latelyDays < fewestDaysForPace || activeLately === 0) return null
  return (activeLately / latelyDays) * everyDay
}

export function recentDaysPerWeek(attendance: Attendance) {
  const exact = exactDaysPerWeek(attendance)
  return exact && Math.max(1, Math.round(exact))
}

export type Option = { count: number; days: number; learnedByTarget?: number }
type Pair = { newPerDay: number; reviewsPerRound: number }
export type FinishOptions = { newPerDay: Option[]; reviewsPerRound: Option[]; both?: Pair & { days: number } }

export type Change = Partial<Pair>

export function describeChange({ newPerDay, reviewsPerRound }: Change) {
  return [newPerDay !== undefined && `每天新單字改成 ${newPerDay} 個`, reviewsPerRound !== undefined && `每輪複習改成 ${reviewsPerRound} 個`].filter(Boolean).join('、')
}

const smallestRound: Pair = { newPerDay: 5, reviewsPerRound: 20 }
const enoughActiveDays = 7
const mostlyUnfinished = 0.8

export function smallerRound({ activeLately, unfinishedLately = 0, newPerDay, reviewsPerRound }: Summary): Change | null {
  if (activeLately < enoughActiveDays || unfinishedLately < activeLately * mostlyUnfinished) return null
  const change = {
    ...(newPerDay > smallestRound.newPerDay && { newPerDay: smallestRound.newPerDay }),
    ...(reviewsPerRound > smallestRound.reviewsPerRound && { reviewsPerRound: smallestRound.reviewsPerRound }),
  }
  return Object.keys(change).length > 0 ? change : null
}

const mostlyFull = 0.8

function describeSlowerDays({ newPerDay, learnedCount }: Pick<Summary, 'newPerDay' | 'learnedCount'>, learnedByTarget: number, days: number) {
  const perDay = Math.round((learnedByTarget - learnedCount) / days)
  if (perDay < 1 || perDay >= newPerDay * mostlyFull) return ''
  return `平均一天大約 ${perDay} 個，沒有每天都學滿 ${newPerDay} 個，因為複習變多時，新單字會先減少。`
}

export function describeTarget({ newPerDay, reviewsPerRound, both }: FinishOptions, summary: Pick<Summary, 'date' | 'newPerDay' | 'wordCount' | 'learnedCount'>, target: string): { text: string; change?: Change } {
  const day = shortDate(target, summary.date)
  const finishesInTime = ({ days }: { days: number }) => days > 0 && days < daysUntil(summary.date, target)
  const now = newPerDay.find(({ count }) => count === summary.newPerDay)
  if (now && finishesInTime(now)) return { text: `照現在的個數，${day} 前學得完整本。` }
  const left = now?.learnedByTarget === undefined ? '' : `照現在的個數，${day} 前大約學過 ${now.learnedByTarget} 個，還差 ${summary.wordCount - now.learnedByTarget} 個。${describeSlowerDays(summary, now.learnedByTarget, daysUntil(summary.date, target))}`
  const moreWords = newPerDay.find(finishesInTime)
  if (moreWords) return inTime(left, { newPerDay: moreWords.count })
  const moreReviews = reviewsPerRound.find(finishesInTime)
  if (moreReviews) return inTime(left, { reviewsPerRound: moreReviews.count })
  if (both && finishesInTime(both)) return inTime(left, { newPerDay: both.newPerDay, reviewsPerRound: both.reviewsPerRound })
  const possible = [...newPerDay, ...reviewsPerRound, ...(both ? [both] : [])].map(({ days }) => days).filter((days) => days > 0)
  const fewestDays = Math.min(...possible)
  if (fewestDays === daysUntil(summary.date, target)) return { text: `${left}調到最多，最早也要到 ${day} 當天才學完。` }
  const soonest = describeFinish(summary.date, fewestDays, daysUntil(summary.date, target))
  return { text: `${left}調到最多，${day} 前還是學不完整本${soonest === '三年以上' ? '' : `，最早大約 ${soonest}學完`}。` }
}

function inTime(left: string, change: Change) {
  return { text: `${left}${describeChange(change)}，就學得完整本。`, change }
}

const fewDaysLate = 45

function describeFinish(date: string, days: number, daysToTarget: number) {
  if (days - daysToTarget > fewDaysLate) return finishDate(date, days)
  const day = new Date(Date.parse(date) + days * msPerDay).toISOString().slice(0, 10)
  return `${shortDate(day, date)} `
}

const nearlyAYear = 330

export function shortDate(day: string, today: string) {
  const year = daysUntil(today, day) >= nearlyAYear ? `${day.slice(0, 4)}/` : ''
  return `${year}${Number(day.slice(5, 7))}/${Number(day.slice(8))}`
}

export function daysUntil(date: string, target: string) {
  return (Date.parse(target) - Date.parse(date)) / msPerDay
}

const daysToReplan = 14

function describePassedTarget(date: string, target: string) {
  if (!target || daysUntil(target, date) > daysToReplan) return null
  return `${shortDate(target, date)} 過了。打開下面，可以把每天的份調輕鬆一點，或填下一個日期。`
}

export function describeTimeLeft({ date, newPerDay, notIntroduced, daysToFinish, daysToFinishAtPace, daysPerWeek = everyDay }: Summary, target: string) {
  if (target < date) return describePassedTarget(date, target)
  if (target === date) return null
  const days = daysUntil(date, target)
  const left = `離 ${shortDate(target, date)} 還有 ${days} 天`
  if (notIntroduced === 0) return `${left}，整本都學過了，把複習做完就好。`
  if (newPerDay === 0) return `${left}。`
  if (daysToFinishAtPace < days) return `${left}，照這樣學得完整本。`
  if (daysToFinish < days) return `${left}，${describePlan({ daysPerWeek })}就學得完整本。`
  return `${left}，${daysPerWeek < everyDay ? `一週來 ${daysPerWeek} 天，` : ''}照現在的個數學不完整本。打開下面，看那天以前學得到幾個、怎麼調。`
}

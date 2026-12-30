import { describePlan, everyDay, farthestProjectedDay, finishDate, roughly, soonCaughtUp, type Summary } from '@/lib/summary'
import type { Difference } from './amount-choices'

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

export type Option = { count: number; days: number; learnedByTarget?: number; daysToCatchUp?: number }
type Pair = { newPerDay: number; reviewsPerRound: number }
export type FinishOptions = { newPerDay: Option[]; reviewsPerRound: Option[]; both?: Pair & { days: number } }

export type Change = Partial<Pair>

const fewestDaysApart = 4

export function differencesFrom(chosen: number, options: Option[]) {
  const now = options.find(({ count }) => count === chosen)
  if (!now) return new Map<number, Difference>()
  const inWords = now.learnedByTarget !== undefined
  const amountOf = ({ days, learnedByTarget = 0 }: Option) => (inWords ? learnedByTarget : days)
  const apart = options.map((option) => ({ option, by: amountOf(option) - amountOf(now) })).filter(({ by }) => Math.abs(by) >= (inWords ? 1 : fewestDaysApart))
  const farthest = Math.max(1, ...apart.map(({ by }) => Math.abs(by)))
  return new Map(
    apart.map(({ option, by }): [number, Difference] => {
      const isCounted = inWords || (option.days < farthestProjectedDay && now.days < farthestProjectedDay)
      const text = inWords ? `${by > 0 ? '多' : '少'} ${Math.abs(by)} 個` : `${by > 0 ? '晚' : '早'} ${roughly(Math.abs(by))}`
      return [option.count, { isMore: by > 0, share: Math.abs(by) / farthest, ...(isCounted && { text }) }]
    }),
  )
}

const fewestAlike = 3
const fewestDaysSaved = 30

export type ReviewLimit = { from: number; wider: { reviewsPerRound: number; saved?: string; days: number } }

export function reviewLimit({ newPerDay, reviewsPerRound }: FinishOptions, reviewsNow: number): ReviewLimit | undefined {
  const last = newPerDay.at(-1)
  const now = reviewsPerRound.find(({ count }) => count === reviewsNow)
  if (!last || !now) return undefined
  const from = newPerDay.findLastIndex(({ days }) => Math.abs(days - last.days) >= fewestDaysApart) + 1
  const wider = reviewsPerRound.find(({ count, days }) => count > reviewsNow && days > 0 && now.days - days >= fewestDaysSaved)
  if (newPerDay.length - from < fewestAlike || !wider) return undefined
  return { from: newPerDay[from].count, wider: { reviewsPerRound: wider.count, days: wider.days, ...(now.days < farthestProjectedDay && { saved: roughly(now.days - wider.days) }) } }
}

export function backlogOutcomes(options: Option[]) {
  const isWaiting = options.some(({ daysToCatchUp = 0 }) => daysToCatchUp > soonCaughtUp)
  return new Map(options.flatMap(({ count, daysToCatchUp }): [number, string][] => (isWaiting && daysToCatchUp !== undefined ? [[count, describeCaughtUp(daysToCatchUp)]] : [])))
}

function describeCaughtUp(days: number) {
  if (days >= farthestProjectedDay) return '累積的補不完'
  return days <= soonCaughtUp ? '累積的幾天就補完' : `累積的 ${roughly(days)}後補完`
}

export function describeChange({ newPerDay, reviewsPerRound }: Change) {
  return [newPerDay !== undefined && `每天新單字改成 ${newPerDay} 個`, reviewsPerRound !== undefined && `複習最多改成 ${reviewsPerRound} 個`].filter(Boolean).join('、')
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

export function describeTarget({ newPerDay, reviewsPerRound, both }: FinishOptions, summary: Pick<Summary, 'date' | 'newPerDay' | 'wordCount' | 'learnedCount'>, target: string): { text: string; change?: Change } {
  const day = shortDate(target, summary.date)
  const finishesInTime = ({ days }: { days: number }) => days > 0 && days < daysUntil(summary.date, target)
  const now = newPerDay.find(({ count }) => count === summary.newPerDay)
  if (now && finishesInTime(now)) return { text: `照現在的個數，${day} 前學得完整本。` }
  const left = now?.learnedByTarget === undefined ? '' : `照現在的個數，${day} 前大約學過 ${now.learnedByTarget} 個，還差 ${summary.wordCount - now.learnedByTarget} 個。`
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
  return { text: left, change }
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
  return `${shortDate(target, date)} 過了，可以填下一個日期`
}

export function describeTimeLeft({ date, newPerDay, notIntroduced, daysToFinish, daysToFinishAtPace, daysPerWeek = everyDay }: Summary, target: string) {
  if (target < date) return describePassedTarget(date, target)
  if (target === date) return null
  const days = daysUntil(date, target)
  const left = `離 ${shortDate(target, date)} 還有 ${days} 天`
  if (notIntroduced === 0) return `${left}，整本都學過了`
  if (newPerDay === 0) return left
  if (daysToFinishAtPace < days) return `${left}，照這樣學得完`
  if (daysToFinish < days) return `${left}，${describePlan({ daysPerWeek })}就學得完`
  return `${left}，${daysPerWeek < everyDay ? `一週來 ${daysPerWeek} 天，` : ''}照現在的個數學不完`
}

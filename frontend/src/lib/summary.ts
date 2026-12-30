import { useQuery } from '@tanstack/react-query'
import { api } from '@/lib/api'
import { keep, kept, rememberTimeZone } from '@/lib/kept-today'
import { savedFirst } from '@/lib/outbox'

export type Summary = {
  date: string
  timeZone?: string
  reviewsDue: number
  reviewsInRound: number
  roundFinished: boolean
  extraRound?: boolean
  newInRound: number
  repeatsInRound: number
  toRecall: number
  extraWordsPaused: boolean
  newGoal: number
  introducedToday: number
  knownToday: number
  carriedOverToday?: number
  reviewedToday: number
  dueTomorrow: number
  newPerDay: number
  reviewsPerRound: number
  streak: number
  days: { date: string; active: boolean }[]
  wordCount: number
  learnedCount: number
  knownCount?: number
  expectsKnown?: boolean
  notIntroduced: number
  learnedThroughPage: number
  newPages?: number[]
  pagesToday?: number[]
  backupOverdue: boolean
  sectionsFinished: string[]
  startedOn: string
  activeDayCount: number
  firmCount: number
  learnedToday?: number
  firmChange?: number
  taughtToday?: number
  weekLearned?: number
  weekFirm?: number
  repeatsLeft?: number
  monthLearned?: number
  monthFirm?: number
  overcame?: { headword: string; times: number }[]
  recalledAgain?: { asked: number; recalled: number }
  firstWeek?: FirstWeek
  recoveredToday?: number
  stillOutToday?: number
  forgottenCount: number
  activeLately: number
  latelyDays: number
  unfinishedLately?: number
  daysToFinish: number
  daysToFinishAtPace: number
  daysSavedByReviews?: number
  daysToCatchUp?: number
  targetDate?: string
  daysPerWeek?: number
  changesTomorrow?: boolean
  finished?: { date: string; activeDays: number; steadyReviews: number }
}

export function useSummary() {
  return useQuery({
    queryKey: ['summary'],
    queryFn: fetchSummary,
    networkMode: 'offlineFirst',
  })
}

const storageKey = 'summary'

async function fetchSummary() {
  const summary = await savedFirst(() => api<Summary>('/summary'))
  if (summary.timeZone) rememberTimeZone(summary.timeZone)
  keep(storageKey, summary, summary.date)
  return summary
}

export function keptSummary() {
  return kept<Summary>(storageKey)
}

export function hasFinishedBook({ wordCount, learnedCount }: Summary) {
  return wordCount > 0 && learnedCount === wordCount
}

export function finishedToday({ date, finished }: Summary) {
  return finished?.date === date
}

function daysFrom(start: string, end: string) {
  return Math.round((Date.parse(end) - Date.parse(start)) / 86_400_000)
}

function fullDate(date: string) {
  const [year, month, day] = date.split('-').map(Number)
  return `${year} 年 ${month} 月 ${day} 日`
}

export function describeJourney({ startedOn, activeDayCount, finished }: Summary) {
  return finished ? `${fullDate(startedOn)}開始，${fullDate(finished.date)}學完，來了 ${finished.activeDays} 天` : `${fullDate(startedOn)}開始，來了 ${activeDayCount} 天`
}

const daysPerMonth = 30
const dayMs = 24 * 60 * 60 * 1000

export function describeRecentGains({ date, startedOn, learnedCount, weekLearned = 0, weekFirm = 0, monthLearned, monthFirm }: Summary) {
  const hasMonth = Date.parse(date) - Date.parse(startedOn) >= daysPerMonth * dayMs
  if (weekLearned === learnedCount && weekFirm === 0) return null
  if (!hasMonth || monthLearned === undefined || monthFirm === undefined) return listGains(7, weekLearned, weekFirm)
  return listGains(daysPerMonth, monthLearned, monthFirm)
}

function listGains(days: number, learned: number, firm: number) {
  const gains = [learned > 0 && `新學 ${learned} 個`, firm > 0 && `記牢 ${firm} 個`].filter(Boolean)
  return gains.length > 0 ? `最近 ${days} 天${gains.join('，')}` : null
}

const mostNamed = 3

export function overcomeWords({ overcame = [] }: Summary) {
  if (overcame.length === 0) return null
  return { named: overcame.slice(0, mostNamed).map(({ headword }) => headword), others: Math.max(0, overcame.length - mostNamed) }
}

export function describeRecalledAgain({ recalledAgain }: Summary) {
  if (!recalledAgain || recalledAgain.recalled === 0) return null
  const { asked, recalled } = recalledAgain
  return `上次忘了的 ${asked} 個，${recalled === asked ? '這次都想起來了' : `這次想起 ${recalled} 個`}`
}

export function describeMissed({ recoveredToday = 0, stillOutToday = 0 }: Summary) {
  const missed = [recoveredToday > 0 && `多問幾次才想起 ${recoveredToday} 個`, stillOutToday > 0 && `${stillOutToday} 個明天先問`].filter(Boolean)
  return missed.length > 0 ? missed.join('，') : null
}

export type FirstWeek = { learned: number; reviewed: number; remembered: number }

const firstLookBack = 8
const daysBetweenLookBacks = 7
const lastLookBack = 43

export function describeFirstWeek(firstWeek: FirstWeek | undefined) {
  if (!firstWeek || firstWeek.remembered * 2 < firstWeek.reviewed) return null
  const { reviewed, remembered } = firstWeek
  return `第一週學的 ${reviewed} 個，還記得 ${remembered} 個`
}

export function looksBackToday({ activeDayCount }: Summary) {
  return activeDayCount >= firstLookBack && activeDayCount <= lastLookBack && (activeDayCount - firstLookBack) % daysBetweenLookBacks === 0
}

export function describeBacklog(summary: Summary) {
  return `可以休息了。${describeCatchingUp(summary)}${describeFewerNewWords(summary)}${describeLaterReviews(summary) ?? ''}`
}

const daysUntilSteady = 90

export function describeLaterReviews({ date, finished, reviewsPerRound }: Summary) {
  if (!finished || finished.steadyReviews === 0 || finished.steadyReviews >= reviewsPerRound) return null
  if (daysFrom(finished.date, date) >= daysUntilSteady) return `之後每天大約 ${finished.steadyReviews} 個，就能一直記得整本書。`
  return `複習會越來越少，照推算兩三個月後每天大約 ${finished.steadyReviews} 個。`
}

export function describeTomorrow({ dueTomorrow, reviewsPerRound, notIntroduced, newGoal }: Summary) {
  const newTomorrow = Math.min(newGoal, notIntroduced)
  if (dueTomorrow === 0) return newTomorrow > 0 ? `明天學 ${newTomorrow} 個新單字。` : '學過的單字快忘記時會再出現。'
  if (dueTomorrow <= reviewsPerRound) return `明天複習 ${dueTomorrow} 個。`
  return `明天要複習的有 ${dueTomorrow} 個，先問最容易忘的 ${reviewsPerRound} 個。`
}

function describeFewerNewWords({ extraWordsPaused, newGoal, newPerDay }: Summary) {
  if (!extraWordsPaused) return ''
  if (newGoal < newPerDay) return `複習變少以前，每天先學 ${newGoal} 個新單字。`
  return `每天仍有 ${newGoal} 個新單字，先不再多加。`
}

export const soonCaughtUp = 10
const mostReviewsPerRound = 50

const oftenUnfinished = 0.25

function canDoMoreReviews({ reviewsPerRound, activeLately = 0, unfinishedLately = 0 }: Summary) {
  return reviewsPerRound < mostReviewsPerRound && unfinishedLately <= activeLately * oftenUnfinished
}

export function describeCatchingUp({ daysToCatchUp }: Summary) {
  if (daysToCatchUp === undefined || daysToCatchUp <= soonCaughtUp) return '其他的之後幾天會輪到。'
  if (daysToCatchUp >= farthestProjectedDay) return '其他的之後會輪到。'
  return `其他的之後會輪到，大約 ${roughly(daysToCatchUp)}後就不會再積著。`
}

const mostDaysByHalfMonth = 180

export function roughly(days: number) {
  if (days < 45) return `${Math.round(days / 7)} 個星期`
  const halfMonths = Math.round(days / 15)
  return halfMonths % 2 === 0 || days > mostDaysByHalfMonth ? `${Math.round(days / 30)} 個月` : `${Math.floor(halfMonths / 2)} 個半月`
}

export function canLearnMore(summary: Summary) {
  return (inRound(summary) === 0 || summary.roundFinished) && !summary.extraWordsPaused && summary.notIntroduced > 0
}

export const everyDay = 7
export const farthestProjectedDay = 1095
const daysPerYear = 365
const nearlyAsPlanned = 0.9

export type Forecast = { finish: string; basis: string }

export function finishForecasts(summary: Summary): Forecast[] {
  const { date, newPerDay, notIntroduced, daysToFinish, daysToFinishAtPace, daysPerWeek } = summary
  if (newPerDay === 0 || notIntroduced === 0) return []
  const planned = { finish: finishDate(date, daysToFinish), basis: `${describePlan(summary)}的話` }
  const recent = finishAtRecentPace(summary)
  const basis = '照最近的步調'
  if (daysPerWeek === undefined && daysToFinishAtPace >= farthestProjectedDay && daysToFinish < farthestProjectedDay) return [{ finish: finishDate(date, daysToFinishAtPace), basis }, planned]
  if (!recent) return [daysPerWeek === undefined && isAlmostAsPlanned(summary) ? { finish: finishDate(date, daysToFinishAtPace), basis } : planned]
  const lately = { finish: recent, basis }
  return daysPerWeek === undefined ? [lately] : [planned, lately]
}

const beyondForecast = '三年以上'

export function nearestForecast(summary: Summary) {
  return finishForecasts(summary).find(({ finish }) => finish !== beyondForecast)
}

function isAlmostAsPlanned({ daysToFinish, daysToFinishAtPace }: Summary) {
  return daysToFinishAtPace !== daysToFinish && daysToFinishAtPace < farthestProjectedDay
}

function finishAtRecentPace(summary: Summary) {
  return differsFromPlan(summary) ? roughFinish(summary.date, summary.daysToFinishAtPace) : null
}

function differsFromPlan({ daysToFinish, daysToFinishAtPace }: Summary) {
  if (daysToFinishAtPace >= farthestProjectedDay) return false
  return Math.min(daysToFinish, daysToFinishAtPace) < Math.max(daysToFinish, daysToFinishAtPace) * nearlyAsPlanned
}

export function finishAsForecast(summary: Summary, daysLater: number, isAtRecentPace: boolean) {
  if (isAtRecentPace && differsFromPlan(summary) && daysLater < farthestProjectedDay) return roughFinish(summary.date, daysLater)
  return finishDate(summary.date, daysLater)
}

const fewestDaysSaved = 30
const fewestShareSaved = 0.1

export function moreReviews(summary: Summary) {
  const { daysToFinishAtPace, daysSavedByReviews = 0, reviewsPerRound } = summary
  if (!canDoMoreReviews(summary)) return null
  if (daysSavedByReviews < fewestDaysSaved || daysSavedByReviews < daysToFinishAtPace * fewestShareSaved) return null
  return { reviewsPerRound: reviewsPerRound + 10, saved: roughly(daysSavedByReviews) }
}

export function describePlan({ daysPerWeek = everyDay }: Pick<Summary, 'daysPerWeek'>) {
  return daysPerWeek < everyDay ? `一週來 ${daysPerWeek} 天、都做完` : '每天都做完'
}

const longBreak = 7

export function describeReturn({ days, learnedCount, reviewsDue, reviewsInRound, reviewedToday, introducedToday }: Summary) {
  if (reviewsInRound === 0 || reviewedToday + introducedToday > 0 || days.at(-2)?.active !== false) return null
  if (reviewsDue <= reviewsInRound) return `${days.at(-3)?.active ? '昨天' : '沒來那幾天'}沒做的也在裡面，做完就跟上了。`
  const hasBeenAway = days.slice(-1 - longBreak).every(({ active }) => !active)
  return hasBeenAway ? `學過的 ${learnedCount} 個都還留著，先做五分鐘也有用。` : '先做五分鐘也有用。'
}

const fewDaysLeft = 45

function roughFinish(date: string, daysLater: number) {
  if (daysLater <= fewDaysLeft) return partOfMonth(date, daysLater)
  const finish = dayAfter(date, daysLater)
  const [year, month] = [finish.getUTCFullYear(), finish.getUTCMonth() + 1]
  if (daysLater < daysPerYear) return `${year} 年 ${month} 月前後`
  return `${year} 年${month <= 4 ? '初' : month <= 8 ? '中' : '底'}`
}

function dayAfter(date: string, days: number) {
  const day = new Date(`${date}T00:00:00Z`)
  day.setUTCDate(day.getUTCDate() + days)
  return day
}

export function finishDate(date: string, daysLater: number) {
  return daysLater >= farthestProjectedDay ? beyondForecast : partOfMonth(date, daysLater)
}

function partOfMonth(date: string, daysLater: number) {
  const finish = dayAfter(date, daysLater)
  const day = finish.getUTCDate()
  const third = day <= 10 ? '上旬' : day <= 20 ? '中旬' : '下旬'
  return `${finish.getUTCFullYear()} 年 ${finish.getUTCMonth() + 1} 月${third}`
}

export function isDoneForToday(summary: Summary) {
  const hasStudied = summary.introducedToday + summary.reviewedToday > 0
  return summary.roundFinished || summary.extraRound === true || (hasStudied && inRound(summary) === 0)
}

export function stepsInRound({ reviewsInRound, newInRound, repeatsInRound, toRecall }: Summary) {
  return reviewsInRound + newInRound * 2 - repeatsInRound + toRecall
}

export function inRound(summary: Summary) {
  return summary.reviewsInRound + summary.newInRound + summary.toRecall
}

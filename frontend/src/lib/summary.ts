import { useQuery } from '@tanstack/react-query'
import { api } from '@/lib/api'
import { keep, kept, rememberTimeZone } from '@/lib/kept-today'
import { savedFirst } from '@/lib/outbox'
import { describePages } from '@/lib/pages'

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

export function wordsLeft({ wordCount, learnedCount }: Summary) {
  return learnedCount * 2 >= wordCount ? wordCount - learnedCount : 0
}

export function describeRepeatsLeft(summary: Summary) {
  const { repeatsLeft = 0 } = summary
  return wordsLeft(summary) > 0 && repeatsLeft > 0 ? `還剩的裡面有 ${repeatsLeft} 個在書裡重複出現，真正沒學過的是 ${wordsLeft(summary) - repeatsLeft} 個。` : null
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

export function describeJourney({ startedOn, activeDayCount, wordCount, firmCount, finished }: Summary) {
  const firm = firmCount > 0 ? `，其中 ${firmCount} 個已經記牢，預計隔三個星期還想得起來` : ''
  const studied = finished ? `${fullDate(finished.date)}學完，中間來學了 ${finished.activeDays} 天` : `來學了 ${activeDayCount} 天`
  return `從 ${fullDate(startedOn)}開始，${studied}，${wordCount} 個單字都學過了${firm}。`
}

function describeGains(days: number, learned: number, firm: number) {
  const gains = [learned > 0 && `新學 ${learned} 個`, firm > 0 && `新記牢 ${firm} 個${learned > 0 && firm > learned ? '（包含更早學的）' : ''}，預計隔三個星期還想得起來`].filter(Boolean)
  return gains.length > 0 ? `最近 ${days} 天${gains.join('，')}。` : null
}

export function describeWeek({ weekFirm = 0 }: Summary) {
  return describeGains(7, 0, weekFirm)
}

const daysPerMonth = 30
const dayMs = 24 * 60 * 60 * 1000

export function describeRecentGains({ date, startedOn, learnedCount, weekLearned = 0, weekFirm = 0, monthLearned, monthFirm, firmCount }: Summary) {
  const hasMonth = Date.parse(date) - Date.parse(startedOn) >= daysPerMonth * dayMs
  if (weekLearned === learnedCount && weekFirm === 0) return null
  if (!hasMonth || monthLearned === undefined || monthFirm === undefined) return describeGains(7, weekLearned, weekFirm)
  const firm = firmCount > monthFirm && monthFirm > 0 ? `記牢的一共 ${firmCount} 個。` : ''
  return describeGains(daysPerMonth, monthLearned, monthFirm)?.concat(firm) ?? null
}

export function describeKnown({ learnedCount, knownCount = 0 }: Pick<Summary, 'learnedCount' | 'knownCount'>) {
  if (knownCount === 0) return null
  return knownCount >= learnedCount ? '都是你早就會的。' : `其中 ${knownCount} 個是你早就會的。`
}

const mostNamed = 3

export function overcomeWords({ overcame = [] }: Summary) {
  if (overcame.length === 0) return null
  return { named: overcame.slice(0, mostNamed).map(({ headword }) => headword), others: Math.max(0, overcame.length - mostNamed) }
}

export function describeRecalledAgain({ recalledAgain }: Summary) {
  if (!recalledAgain || recalledAgain.recalled === 0) return null
  const { asked, recalled } = recalledAgain
  return `今天問到上次複習時忘了的 ${asked} 個，${recalled === asked ? '都想起來了' : `想起 ${recalled} 個`}。`
}

export function describeMissed({ recoveredToday = 0, stillOutToday = 0 }: Summary) {
  const recovered = recoveredToday > 0 && `今天有 ${recoveredToday} 個先忘了，再問一次才想起來`
  const stillOut = stillOutToday > 0 && `${recovered ? '另外 ' : '今天有 '}${stillOutToday} 個一直沒想起來，明天會先問`
  const missed = [recovered, stillOut].filter(Boolean)
  return missed.length > 0 ? `${missed.join('；')}。` : null
}

export type FirstWeek = { learned: number; reviewed: number; remembered: number }

const firstLookBack = 8
const daysBetweenLookBacks = 7
const lastLookBack = 43

export function describeFirstWeek(firstWeek: FirstWeek | undefined) {
  if (!firstWeek || firstWeek.remembered * 2 < firstWeek.reviewed) return null
  const { learned, reviewed, remembered } = firstWeek
  const asked = reviewed === learned ? `第一週學的 ${learned} 個單字裡` : `第一週學的 ${learned} 個單字，再問過的 ${reviewed} 個裡`
  return `${asked}，最近一次有 ${remembered} 個還想得起來。`
}

export function looksBackToday({ activeDayCount }: Summary) {
  return activeDayCount >= firstLookBack && activeDayCount <= lastLookBack && (activeDayCount - firstLookBack) % daysBetweenLookBacks === 0
}

export function describeBacklog(summary: Summary) {
  return `今天最該複習的都做完了，可以休息了。${describeCatchingUp(summary)}${describeFewerNewWords(summary)}${describeLaterReviews(summary) ?? ''}`
}

const daysUntilSteady = 90

export function describeLaterReviews({ date, finished, reviewsPerRound }: Summary) {
  if (!finished || finished.steadyReviews === 0 || finished.steadyReviews >= reviewsPerRound) return null
  if (daysFrom(finished.date, date) >= daysUntilSteady) return `之後每天大約 ${finished.steadyReviews} 個，就能一直記得整本書。`
  return `複習會越來越少，照推算兩三個月後每天大約 ${finished.steadyReviews} 個。`
}

export function reviewsTomorrow({ dueTomorrow, reviewsPerRound }: Summary) {
  return Math.min(dueTomorrow, reviewsPerRound)
}

function describeFewerNewWords({ extraWordsPaused, newGoal, newPerDay }: Summary) {
  if (!extraWordsPaused) return ''
  if (newGoal < newPerDay) return `複習多的時候每天先學 ${newGoal} 個新單字，等複習變少就會回到 ${newPerDay} 個。`
  return `這段時間每天仍有 ${newGoal} 個新單字，先不再多加。`
}

const longBacklogDays = 21
const fewDays = 10
const mostReviewsPerRound = 50

const oftenUnfinished = 0.25

function canDoMoreReviews({ reviewsPerRound, activeLately = 0, unfinishedLately = 0 }: Summary) {
  return reviewsPerRound < mostReviewsPerRound && unfinishedLately <= activeLately * oftenUnfinished
}

export function describeCatchingUp(summary: Summary) {
  const { daysToCatchUp, finished } = summary
  if (daysToCatchUp === undefined) return '其他的之後幾天會輪到，不用一次補完。'
  const advice = canDoMoreReviews(summary) ? '，想快一點可以把每輪複習調多' : ''
  if (daysToCatchUp >= farthestProjectedDay) return `其他的之後會輪到；照現在的個數，等著複習的會一直有${advice}。`
  if (finished && daysToCatchUp > 0 && daysToCatchUp <= fewDays) return `其他的之後會輪到，不用一次補完。每天還有新到期的，照每天一輪，大約 ${daysToCatchUp} 天後就不會再積著。`
  if (daysToCatchUp <= fewDays) return '其他的之後會輪到，不用一次補完，每天做一輪就跟得上。'
  return `其他的之後會輪到，不用一次補完。每天還有新到期的，照每天一輪，大約 ${roughly(daysToCatchUp)}後就不會再積著${daysToCatchUp >= longBacklogDays ? advice : ''}。`
}

const mostDaysByHalfMonth = 180

function roughly(days: number) {
  if (days < 45) return `${Math.round(days / 7)} 個星期`
  const halfMonths = Math.round(days / 15)
  return halfMonths % 2 === 0 || days > mostDaysByHalfMonth ? `${Math.round(days / 30)} 個月` : `${Math.floor(halfMonths / 2)} 個半月`
}

export function canLearnMore(summary: Summary) {
  return (inRound(summary) === 0 || summary.roundFinished) && !summary.extraWordsPaused && summary.notIntroduced > 0
}

export const everyDay = 7
const farthestProjectedDay = 1095
const daysPerYear = 365
const nearlyAsPlanned = 0.9
const noticeablyLater = 1.15

export function finishEstimate({ date, newPerDay, daysToFinish, notIntroduced }: Summary) {
  if (newPerDay === 0 || notIntroduced === 0) return null
  return finishText(date, daysToFinish)
}

export function finishAtRecentPace({ date, newPerDay, notIntroduced, daysToFinish, daysToFinishAtPace, activeLately, latelyDays, unfinishedLately }: Summary) {
  if (newPerDay === 0 || notIntroduced === 0 || daysToFinishAtPace >= farthestProjectedDay) return null
  if (Math.min(daysToFinish, daysToFinishAtPace) >= Math.max(daysToFinish, daysToFinishAtPace) * nearlyAsPlanned) return null
  return `${describeRecentDays({ activeLately, latelyDays, unfinishedLately })}大約 ${roughFinish(date, daysToFinishAtPace)}學完。`
}

function describeRecentDays({ activeLately, latelyDays, unfinishedLately = 0 }: Pick<Summary, 'activeLately' | 'latelyDays' | 'unfinishedLately'>) {
  if (activeLately === latelyDays && unfinishedLately === 0) return '照最近做的份量，'
  const partial = unfinishedLately > 0 ? `，其中 ${unfinishedLately} 天沒做完一輪` : ''
  return `到昨天為止的 ${latelyDays} 天來了 ${activeLately} 天${partial}。照這樣，`
}

const fewestDaysSaved = 30
const fewestShareSaved = 0.1

export function describeMoreReviews(summary: Summary) {
  const { daysToFinishAtPace, daysSavedByReviews = 0, reviewsPerRound } = summary
  if (!canDoMoreReviews(summary)) return null
  if (daysSavedByReviews < fewestDaysSaved || daysSavedByReviews < daysToFinishAtPace * fewestShareSaved) return null
  return `每輪複習改成 ${reviewsPerRound + 10} 個的話，大約早 ${roughly(daysSavedByReviews)}學完。`
}

export function describePlan({ daysPerWeek = everyDay }: Pick<Summary, 'daysPerWeek'>) {
  return daysPerWeek < everyDay ? `一週來 ${daysPerWeek} 天、都做完` : '每天都做完'
}

export function isSlowedByReviews({ newPerDay, daysToFinish, notIntroduced, daysPerWeek = everyDay }: Summary) {
  return newPerDay > 0 && (daysToFinish * daysPerWeek) / everyDay > (notIntroduced / newPerDay) * noticeablyLater
}

const longBreak = 7

export function describeReturn({ days, learnedCount, reviewsDue, reviewsInRound, reviewedToday, introducedToday }: Summary) {
  if (reviewsInRound === 0 || reviewedToday + introducedToday > 0 || days.at(-2)?.active !== false) return null
  if (reviewsDue > reviewsInRound) {
    const hasBeenAway = days.slice(-1 - longBreak).every(({ active }) => !active)
    return `${hasBeenAway ? `隔了一陣子也沒關係，學過的 ${learnedCount} 個都還留著。` : ''}先做五分鐘也有用。`
  }
  return `${days.at(-3)?.active ? '昨天' : '沒來那幾天'}沒做的複習也排在今天，做完就跟上了。最容易忘的排在前面，先做五分鐘也有用。`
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

function finishText(date: string, daysLater: number) {
  return daysLater >= farthestProjectedDay ? '要三年以上才會學完' : `大約 ${partOfMonth(date, daysLater)}學完`
}

export function finishDate(date: string, daysLater: number) {
  return daysLater >= farthestProjectedDay ? '三年以上' : partOfMonth(date, daysLater)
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

export function describePagesToday({ pagesToday = [] }: Summary) {
  return pagesToday.length > 0 && `今天的新單字在書本${describePages(pagesToday)}。`
}

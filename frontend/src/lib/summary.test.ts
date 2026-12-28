import { expect, test } from 'vitest'
import { describeCatchingUp, describeBacklog, describeFirstWeek, describeKnown, describeLaterReviews, describeMissed, describeMoreReviews, describePlan, describeRecalledAgain, describeRecentGains, describeRepeatsLeft, describeReturn, overcomeWords, finishAtRecentPace, finishEstimate, isSlowedByReviews, looksBackToday, reviewsTomorrow, type Summary, wordsLeft } from './summary'

const base = { date: '2026-12-22', newPerDay: 10, daysToFinish: 9, notIntroduced: 100 } as Summary

test('the finish estimate counts the days after today', () => {
  expect(finishEstimate(base)).toBe('大約 2026 年 12 月下旬學完')
  expect(finishEstimate({ ...base, daysToFinish: 10 })).toBe('大約 2027 年 1 月上旬學完')
  expect(finishEstimate({ ...base, daysToFinish: 21 })).toBe('大約 2027 年 1 月中旬學完')
})

test('there is no finish estimate without new words', () => {
  expect(finishEstimate({ ...base, newPerDay: 0 })).toBeNull()
  expect(finishEstimate({ ...base, notIntroduced: 0 })).toBeNull()
})

test('the finish at the recent pace is told when it is later than planned', () => {
  const slower = { ...base, daysToFinishAtPace: 45, activeLately: 17, latelyDays: 23 }
  expect(finishAtRecentPace(slower)).toBe('到昨天為止的 23 天來了 17 天。照這樣，大約 2027 年 2 月上旬學完。')
  expect(finishAtRecentPace({ ...slower, unfinishedLately: 9 })).toBe('到昨天為止的 23 天來了 17 天，其中 9 天沒做完一輪。照這樣，大約 2027 年 2 月上旬學完。')
  const everyDay = { ...slower, activeLately: 23, unfinishedLately: 9 }
  const pace = '到昨天為止的 23 天來了 23 天，其中 9 天沒做完一輪。照這樣，'
  expect(finishAtRecentPace({ ...everyDay, daysToFinishAtPace: 76 })).toBe(pace + '大約 2027 年 3 月前後學完。')
  expect(finishAtRecentPace({ ...everyDay, unfinishedLately: 0, daysToFinishAtPace: 76 })).toBe('照最近做的份量，大約 2027 年 3 月前後學完。')
  expect(finishAtRecentPace({ ...everyDay, daysToFinishAtPace: 255 })).toBe(pace + '大約 2027 年 9 月前後學完。')
  expect(finishAtRecentPace({ ...everyDay, daysToFinishAtPace: 480 })).toBe(pace + '大約 2028 年初學完。')
  expect(finishAtRecentPace({ ...everyDay, daysToFinishAtPace: 619 })).toBe(pace + '大約 2028 年底學完。')
  expect(finishAtRecentPace({ ...slower, daysToFinish: 42 })).toBeNull()
  expect(finishAtRecentPace({ ...everyDay, daysToFinish: 900, daysToFinishAtPace: 480, daysPerWeek: 3 })).toBe(pace + '大約 2028 年初學完。')
  expect(finishAtRecentPace({ ...slower, newPerDay: 0 })).toBeNull()
  expect(finishAtRecentPace({ ...slower, daysToFinishAtPace: 1095 })).toBeNull()
})

test('more reviews per round are suggested when they save at least a month', () => {
  const slow = { ...base, reviewsPerRound: 40, daysToFinishAtPace: 553, daysSavedByReviews: 101 }
  expect(describeMoreReviews(slow)).toBe('每輪複習改成 50 個的話，大約早 3 個半月學完。')
  expect(describeMoreReviews({ ...slow, activeLately: 20, unfinishedLately: 8 })).toBeNull()
  expect(describeMoreReviews({ ...slow, daysSavedByReviews: 29 })).toBeNull()
  expect(describeMoreReviews({ ...slow, daysSavedByReviews: 50 })).toBeNull()
  expect(describeMoreReviews({ ...slow, daysSavedByReviews: undefined })).toBeNull()
})

test('a finish well after the plain count is explained', () => {
  expect(isSlowedByReviews({ ...base, daysToFinish: 11 })).toBe(false)
  expect(isSlowedByReviews({ ...base, daysToFinish: 12 })).toBe(true)
  expect(isSlowedByReviews({ ...base, newPerDay: 0, daysToFinish: 0 })).toBe(false)
})

test('the first round after a missed day explains why it is longer', () => {
  const missed = { ...base, reviewsDue: 25, reviewsInRound: 25, reviewedToday: 0, introducedToday: 0, days: [{ date: '2026-12-21', active: false }, { date: '2026-12-22', active: false }] }
  expect(describeReturn(missed)).toMatch(/^沒來那幾天沒做的複習/)
  expect(describeReturn({ ...missed, days: [{ date: '2026-12-20', active: true }, ...missed.days] })).toMatch(/^昨天沒做的複習/)
  expect(describeReturn({ ...missed, reviewedToday: 1 })).toBeNull()
  expect(describeReturn({ ...missed, days: [{ date: '2026-12-21', active: true }, missed.days[1]] })).toBeNull()
  const backlog = { ...missed, reviewsDue: 40, learnedCount: 300, days: Array.from({ length: 14 }, (_, index) => ({ date: '', active: index < 8 })) }
  expect(describeReturn(backlog)).toBe('先做五分鐘也有用。')
  expect(describeReturn({ ...backlog, days: backlog.days.map((day, index) => ({ ...day, active: index < 6 })) })).toBe('隔了一陣子也沒關係，學過的 300 個都還留著。先做五分鐘也有用。')
})

test('a backlog says when it will be gone, and how to get there sooner', () => {
  const backlog = { ...base, reviewsPerRound: 40 }
  expect(describeCatchingUp(backlog)).toBe('其他的之後幾天會輪到，不用一次補完。')
  for (const daysToCatchUp of [0, 3, 5]) expect(describeCatchingUp({ ...backlog, daysToCatchUp })).toBe('其他的之後會輪到，不用一次補完，每天做一輪就跟得上。')
  expect(describeCatchingUp({ ...backlog, daysToCatchUp: 45 })).toBe('其他的之後會輪到，不用一次補完。每天還有新到期的，照每天一輪，大約 1 個半月後就不會再積著，想快一點可以把每輪複習調多。')
  expect(describeCatchingUp({ ...backlog, daysToCatchUp: 45, reviewsPerRound: 50 })).toContain('1 個半月後就不會再積著。')
  expect(describeCatchingUp({ ...backlog, daysToCatchUp: 1095 })).toContain('會一直有，想快一點可以把每輪複習調多。')
  expect(describeCatchingUp({ ...backlog, daysToCatchUp: 1095, activeLately: 20, unfinishedLately: 8 })).toContain('會一直有。')
})

test('the words left are told from halfway on', () => {
  expect(wordsLeft({ ...base, wordCount: 1898, learnedCount: 948 })).toBe(0)
  expect(wordsLeft({ ...base, wordCount: 1898, learnedCount: 1430 })).toBe(468)
})

test('gains are told over a month once there is one', () => {
  const gains = { ...base, date: '2026-12-22', weekLearned: 12, weekFirm: 4, monthLearned: 90, monthFirm: 60 }
  expect(describeRecentGains({ ...gains, startedOn: '2026-12-01' })).toContain('最近 7 天新學 12 個，新記牢 4 個')
  expect(describeRecentGains({ ...gains, startedOn: '2026-10-01' })).toContain('最近 30 天新學 90 個，新記牢 60 個')
  expect(describeRecentGains({ ...gains, startedOn: '2026-10-01', monthFirm: 120 })).toContain('新記牢 120 個（包含更早學的）')
  expect(describeRecentGains({ ...gains, startedOn: '2026-10-01', firmCount: 300 })).toMatch(/想得起來。記牢的一共 300 個。$/)
  expect(describeRecentGains({ ...gains, startedOn: '2026-12-01', learnedCount: 12, weekFirm: 0 })).toBeNull()
})

test('words that come up twice in the book are told apart from the ones never learned', () => {
  expect(describeRepeatsLeft({ ...base, wordCount: 1000, learnedCount: 600, repeatsLeft: 90 })).toBe('還剩的裡面有 90 個在書裡重複出現，真正沒學過的是 310 個。')
  expect(describeRepeatsLeft({ ...base, wordCount: 1000, learnedCount: 100, repeatsLeft: 90 })).toBeNull()
  expect(describeRepeatsLeft({ ...base, wordCount: 1000, learnedCount: 600 })).toBeNull()
})

test('words that used to be forgotten are named, the rest are counted', () => {
  const overcame = ['aa', 'bb', 'cc', 'dd', 'ee'].map((headword) => ({ headword, times: 3 }))
  expect(overcomeWords({ ...base, overcame })).toEqual({ named: ['aa', 'bb', 'cc'], others: 2 })
  expect(overcomeWords({ ...base, overcame: [] })).toBeNull()
})

test('the end of a round tells how many words missed last time came back', () => {
  expect(describeRecalledAgain({ ...base, recalledAgain: { asked: 5, recalled: 3 } })).toBe('今天問到上次複習時忘了的 5 個，想起 3 個。')
  expect(describeRecalledAgain({ ...base, recalledAgain: { asked: 5, recalled: 5 } })).toBe('今天問到上次複習時忘了的 5 個，都想起來了。')
  expect(describeRecalledAgain({ ...base, recalledAgain: { asked: 5, recalled: 0 } })).toBeNull()
  expect(describeRecalledAgain(base)).toBeNull()
})

test('words missed today are told apart by whether they came back', () => {
  expect(describeMissed({ ...base, recoveredToday: 3 })).toBe('今天有 3 個先忘了，再問一次才想起來。')
  expect(describeMissed({ ...base, recoveredToday: 3, stillOutToday: 2 })).toBe('今天有 3 個先忘了，再問一次才想起來；另外 2 個一直沒想起來，明天會先問。')
  expect(describeMissed({ ...base, stillOutToday: 2 })).toBe('今天有 2 個一直沒想起來，明天會先問。')
  expect(describeMissed(base)).toBeNull()
})

test('the first week is mentioned only when at least half of it is still known', () => {
  expect(describeFirstWeek({ learned: 70, reviewed: 58, remembered: 51 })).toBe('第一週學的 70 個單字，再問過的 58 個裡，最近一次有 51 個還想得起來。')
  expect(describeFirstWeek({ learned: 58, reviewed: 58, remembered: 51 })).toBe('第一週學的 58 個單字裡，最近一次有 51 個還想得起來。')
  expect(describeFirstWeek({ learned: 70, reviewed: 58, remembered: 20 })).toBeNull()
  expect(describeFirstWeek(undefined)).toBeNull()
})

test('the end of a round looks back every seventh day of the first six weeks', () => {
  const days = Array.from({ length: 60 }, (_, index) => index + 1)
  expect(days.filter((activeDayCount) => looksBackToday({ ...base, activeDayCount }))).toEqual([8, 15, 22, 29, 36, 43])
})

test('a backlog still says how many new words come each day', () => {
  expect(describeBacklog({ ...base, extraWordsPaused: true, newPerDay: 10, newGoal: 3 })).toContain('每天先學 3 個新單字，等複習變少就會回到 10 個')
  expect(describeBacklog({ ...base, extraWordsPaused: true, newPerDay: 10, newGoal: 10 })).toContain('每天仍有 10 個新單字')
  expect(describeBacklog({ ...base, extraWordsPaused: false, newGoal: 10 })).not.toContain('新單字')
})

test('after the last word the backlog says how soon it is gone and how light it gets', () => {
  const finished = { ...base, notIntroduced: 0, reviewsPerRound: 40, daysToCatchUp: 6, dueTomorrow: 138, finished: { date: '2026-12-22', activeDays: 371, steadyReviews: 18 } }
  expect(describeBacklog(finished)).toBe('今天最該複習的都做完了，可以休息了。其他的之後會輪到，不用一次補完。每天還有新到期的，照每天一輪，大約 6 天後就不會再積著。複習會越來越少，照推算兩三個月後每天大約 18 個。')
  expect(describeLaterReviews({ ...finished, reviewsPerRound: 15 })).toBeNull()
  expect(describeLaterReviews({ ...finished, date: '2027-03-21' })).toContain('越來越少')
  expect(describeLaterReviews({ ...finished, date: '2027-03-22' })).toBe('之後每天大約 18 個，就能一直記得整本書。')
  expect(reviewsTomorrow(finished)).toBe(40)
  expect(reviewsTomorrow({ ...finished, dueTomorrow: 7 })).toBe(7)
})

test('days off that were planned are not mistaken for slowing reviews', () => {
  expect(isSlowedByReviews({ ...base, daysToFinish: 17 })).toBe(true)
  expect(isSlowedByReviews({ ...base, daysToFinish: 17, daysPerWeek: 4 })).toBe(false)
  expect(describePlan({})).toBe('每天都做完')
  expect(describePlan({ daysPerWeek: 4 })).toBe('一週來 4 天、都做完')
})

test('words known from the start are told apart from the ones learned', () => {
  expect(describeKnown({ learnedCount: 101, knownCount: 20 })).toBe('其中 20 個是你早就會的。')
  expect(describeKnown({ learnedCount: 4, knownCount: 4 })).toBe('都是你早就會的。')
  expect(describeKnown({ learnedCount: 4 })).toBeNull()
})

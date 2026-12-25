import type { Word } from '@/lib/book'
import type { Summary } from '@/lib/summary'
import { isPreparingExam } from '@/lib/target-date'
import type { ReadingTitle } from './api'

const storageKey = 'passed-stories'

export function passedStories(): number[] {
  try {
    return JSON.parse(localStorage.getItem(storageKey) ?? '[]') as number[]
  } catch {
    return []
  }
}

export function keepPassedStories(ids: number[]) {
  try {
    localStorage.setItem(storageKey, JSON.stringify(ids))
  } catch {
    return
  }
}

const fewestForLongStories = 300
const fewestForgotten = 2

export function forgottenIn({ forgottenCount = 0 }: Pick<ReadingTitle, 'forgottenCount'>) {
  return forgottenCount >= fewestForgotten ? forgottenCount : 0
}

export function suggestedStories(readings: ReadingTitle[], { learnedThroughPage, learnedCount, ...plan }: Pick<Summary, 'learnedThroughPage' | 'learnedCount' | 'date' | 'targetDate'>) {
  const stories = readings.filter(({ extra, finished, page }) => extra && !finished && page <= learnedThroughPage).toSorted((a, b) => forgottenIn(b) - forgottenIn(a) || b.page - a.page || b.id - a.id)
  if (learnedCount < fewestForLongStories) return stories.toSorted((a, b) => Number(isEasy(b)) - Number(isEasy(a)))
  return isPreparingExam(plan) ? stories.toSorted((a, b) => Number(isFromWork(b)) - Number(isFromWork(a))) : stories
}

const easyEnding = '（簡單）'
const workEnding = /（[^）]+）$/

export function isEasy({ translation }: Pick<ReadingTitle, 'translation'>) {
  return translation.endsWith(easyEnding)
}

function isFromWork(story: ReadingTitle) {
  return !isEasy(story) && workEnding.test(story.translation)
}

export function splitByKind(stories: ReadingTitle[]) {
  return [
    { title: '簡單的短文', stories: stories.filter(isEasy) },
    { title: '信件、公告與對話', stories: stories.filter(isFromWork) },
    { title: '延伸短文', stories: stories.filter((story) => !isEasy(story) && !isFromWork(story)) },
  ]
}

const fewestShared = 2

export function storySharedBy(words: Pick<Word, 'headword' | 'story' | 'storyIds'>[], readings: ReadingTitle[], learnedThroughPage: number) {
  const readable = readings.filter(({ extra, page }) => extra && page <= learnedThroughPage).toSorted((a, b) => Number(a.finished) - Number(b.finished))
  const shared = readable.map((story) => ({ story, headwords: [...new Set(words.filter((word) => word.story?.readingId === story.id || word.storyIds?.includes(story.id)).map(({ headword }) => headword))] }))
  const best = shared.reduce<(typeof shared)[number] | null>((most, next) => (next.headwords.length > (most?.headwords.length ?? 0) ? next : most), null)
  return best && best.headwords.length >= fewestShared ? best : null
}

export function nextStory(stories: ReadingTitle[], passed: number[]) {
  return stories.find(({ id }) => !passed.includes(id)) ?? stories[0]
}

export function afterPassing(stories: ReadingTitle[], passed: number[], id: number) {
  const next = [...passed, id]
  return stories.every((story) => next.includes(story.id)) ? [] : next
}

export function storiesNamed(readings: ReadingTitle[], text: string) {
  const typed = text.trim().toLowerCase()
  if (typed.length < 2) return []
  return readings.filter(({ title, translation }) => title.toLowerCase().includes(typed) || translation.includes(typed))
}

export const daysBeforeRedoing = 3
const dayMs = 86_400_000

export function missedPassage(readings: ReadingTitle[], today: string) {
  const [longest] = readings
    .flatMap((reading) => (reading.missedOn && Date.parse(today) - Date.parse(reading.missedOn) >= daysBeforeRedoing * dayMs ? [{ ...reading, missedOn: reading.missedOn }] : []))
    .toSorted((a, b) => a.missedOn.localeCompare(b.missedOn))
  if (!longest) return undefined
  const { id, title, gapsMissed = 0, questionsMissed = 0 } = longest
  return gapsMissed > 0
    ? { id, title, kind: '段落填空', missed: gapsMissed, unit: '格', path: 'gaps' }
    : { id, title, kind: '閱讀測驗', missed: questionsMissed, unit: '題', path: 'questions' }
}

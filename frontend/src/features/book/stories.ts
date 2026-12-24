import type { Word } from '@/lib/book'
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

export function suggestedStories(readings: ReadingTitle[], learnedThroughPage: number) {
  return readings.filter(({ extra, finished, page }) => extra && !finished && page <= learnedThroughPage).reverse()
}

const easyEnding = '（簡單）'
const workEnding = /（[^）]+）$/

export function splitByKind(stories: ReadingTitle[]) {
  const isEasy = ({ translation }: ReadingTitle) => translation.endsWith(easyEnding)
  const isFromWork = (story: ReadingTitle) => !isEasy(story) && workEnding.test(story.translation)
  return [
    { title: '簡單的短文', stories: stories.filter(isEasy) },
    { title: '信件、公告與對話', stories: stories.filter(isFromWork) },
    { title: '延伸短文', stories: stories.filter((story) => !isEasy(story) && !isFromWork(story)) },
  ]
}

const fewestShared = 2

export function storySharedBy(words: Pick<Word, 'headword' | 'story'>[], readings: ReadingTitle[], learnedThroughPage: number) {
  const readable = readings.filter(({ extra, page }) => extra && page <= learnedThroughPage)
  const shared = readable.map((story) => ({ story, headwords: [...new Set(words.filter((word) => word.story?.readingId === story.id).map(({ headword }) => headword))] }))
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

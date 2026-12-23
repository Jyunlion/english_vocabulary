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

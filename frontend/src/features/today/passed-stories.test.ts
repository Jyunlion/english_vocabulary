import { expect, test } from 'vitest'
import type { ReadingTitle } from '@/features/book/api'
import { afterPassing, nextStory, suggestedStories } from './passed-stories'

function story(id: number, page: number, finished = false): ReadingTitle {
  return { id, page, finished, title: `Story ${id}`, translation: '', extra: true, own: false }
}

test('only unread stories with learned words are suggested', () => {
  const readings = [story(1, 3, true), story(2, 5), story(3, 9), { ...story(4, 1), extra: false }]
  expect(suggestedStories(readings, 6).map(({ id }) => id)).toEqual([2])
  expect(nextStory([], [])).toBeUndefined()
})

test('passed stories come back after the others were offered', () => {
  const stories = [story(1, 1), story(2, 2)]
  const once = afterPassing(stories, [], 1)
  expect(nextStory(stories, once).id).toBe(2)
  const twice = afterPassing(stories, once, 2)
  expect(twice).toEqual([])
  expect(nextStory(stories, twice).id).toBe(1)
})

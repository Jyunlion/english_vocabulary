import { expect, test } from 'vitest'
import type { ReadingTitle } from './api'
import { afterPassing, nextStory, storiesNamed, suggestedStories } from './stories'

function story(id: number, page: number, finished = false): ReadingTitle {
  return { id, page, finished, title: `Story ${id}`, translation: '', extra: true, own: false }
}

test('unread stories with learned words are suggested, the latest first', () => {
  const readings = [story(1, 3, true), story(2, 5), story(3, 6), story(5, 9), { ...story(4, 1), extra: false }]
  expect(suggestedStories(readings, 6).map(({ id }) => id)).toEqual([3, 2])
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

test('stories are found by either title', () => {
  const readings = [{ ...story(1, 1), title: 'The Clockmaker', translation: '鐘錶匠' }, story(2, 2)]
  expect(storiesNamed(readings, 'clock').map(({ id }) => id)).toEqual([1])
  expect(storiesNamed(readings, '鐘錶').map(({ id }) => id)).toEqual([1])
  expect(storiesNamed(readings, 'c')).toEqual([])
})

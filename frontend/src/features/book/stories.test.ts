import { expect, test } from 'vitest'
import type { ReadingTitle } from './api'
import { afterPassing, awaitedEpisode, missedPassage, nextFromWork, nextStory, rankedPassages, scoredExercisesIn, splitByKind, storiesLike, storiesNamed, storySharedBy, suggestedStories } from './stories'

function story(id: number, page: number, finished = false): ReadingTitle {
  return { id, page, finished, title: `Story ${id}`, translation: '', extra: true, own: false }
}

test('unread stories with learned words are suggested, the latest first', () => {
  const readings = [story(1, 3, true), story(2, 5), story(3, 6), story(5, 9), { ...story(4, 1), extra: false }]
  expect(suggestedStories(readings, { learnedThroughPage: 6, learnedCount: 300, date: '2026-03-10' }).map(({ id }) => id)).toEqual([3, 2])
  expect(nextStory([], [])).toBeUndefined()
})

test('stories with several words forgotten lately come first', () => {
  const readings = [{ ...story(1, 2), forgottenCount: 3 }, { ...story(2, 3), forgottenCount: 4 }, { ...story(3, 4), forgottenCount: 1 }, story(4, 5), { ...story(5, 9), forgottenCount: 9 }]
  expect(suggestedStories(readings, { learnedThroughPage: 6, learnedCount: 300, date: '2026-03-10' }).map(({ id }) => id)).toEqual([2, 1, 4, 3])
})

test('letters and notices come first while an exam date is still ahead', () => {
  const readings = [{ ...story(1, 2), translation: '停水（公告）' }, story(2, 3), { ...story(3, 4), translation: '小狗（簡單）' }]
  const idsOn = (date: string, targetDate?: string) => suggestedStories(readings, { learnedThroughPage: 6, learnedCount: 300, date, targetDate }).map(({ id }) => id)
  expect(idsOn('2026-03-10')).toEqual([3, 2, 1])
  expect(idsOn('2026-03-10', '2026-03-28')).toEqual([1, 3, 2])
  expect(idsOn('2026-03-28', '2026-03-28')).toEqual([3, 2, 1])
})

test('easy stories come first until three hundred words are learned', () => {
  const readings = [{ ...story(1, 2), translation: '停水（公告）' }, { ...story(2, 3), translation: '小狗（簡單）' }, story(3, 4)]
  const idsAt = (learnedCount: number) => suggestedStories(readings, { learnedThroughPage: 6, learnedCount, date: '2026-03-10', targetDate: '2026-03-28' }).map(({ id }) => id)
  expect(idsAt(40)).toEqual([2, 3, 1])
  expect(idsAt(300)).toEqual([1, 3, 2])
})

test('only the next episode of the serial is suggested, before the other stories', () => {
  const episode = (id: number, number: number, page: number, finished = false) => ({ ...story(id, page, finished), translation: `燈塔 ${number}：門（連載）` })
  const readings = [story(1, 6), episode(2, 10, 9), episode(3, 2, 5), episode(4, 1, 2, true), { ...story(5, 3), translation: '停水（公告）' }]
  const idsAt = (learnedThroughPage: number) => suggestedStories(readings, { learnedThroughPage, learnedCount: 300, date: '2026-03-10' }).map(({ id }) => id)
  expect(idsAt(4)).toEqual([5])
  expect(idsAt(9)).toEqual([3, 1, 5])
  expect(awaitedEpisode(readings, 4)?.id).toBe(3)
  expect(awaitedEpisode(readings, 5)).toBeNull()
  expect(awaitedEpisode(readings.filter(({ finished }) => !finished), 4)).toBeNull()
  expect(splitByKind(readings).map(({ stories }) => stories.map(({ id }) => id))).toEqual([[4, 3, 2], [], [], [], [5], [1]])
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
  expect(storiesNamed(readings, 'lock')).toEqual([])
})

test('the story with most of the forgotten words is offered once its words are learned', () => {
  const inStory = (headword: string, readingId: number) => ({ headword, story: { readingId, title: '', text: '', focus: [], paragraphTranslation: '' } })
  const words = [inStory('lamp', 1), inStory('river', 2), inStory('chair', 2), inStory('chair', 2), inStory('key', 3), inStory('window', 3), inStory('cloud', 3), { headword: 'shoe', story: null }]
  const readings = [story(1, 1), story(2, 2), story(3, 9)]
  expect(storySharedBy(words, readings, 5)).toMatchObject({ story: { id: 2 }, headwords: ['river', 'chair'] })
  expect(storySharedBy(words, readings, 9)?.story.id).toBe(3)
  expect(storySharedBy(words, readings, 1)).toBeNull()
  expect(storySharedBy([], readings, 9)).toBeNull()
})

test('every story a word appears in counts, and one not read yet comes first', () => {
  const words = ['lamp', 'river'].map((headword) => ({ headword, story: null, storyIds: [1, 2] }))
  expect(storySharedBy(words, [story(1, 1), story(2, 2)], 5)?.story.id).toBe(1)
  expect(storySharedBy(words, [story(1, 1, true), story(2, 2)], 5)?.story.id).toBe(2)
})

test('easy stories and everyday papers are listed apart from the longer stories', () => {
  const stories = ['肚子餓的狗（簡單）', '電梯維修（公告）', '夜間教師'].map((translation, index) => ({ ...story(index, 1), translation }))
  expect(splitByKind(stories).flatMap(({ stories: listed }) => listed.map(({ translation }) => translation))).toEqual(['肚子餓的狗（簡單）', '電梯維修（公告）', '夜間教師'])
})

test('a passage answered wrong is asked again after three days, the longest waiting first', () => {
  const missed = (id: number, missedOn: string | null, counts = {}) => ({ ...story(id, 1, true), missedOn, ...counts })
  const readings = [missed(1, null), missed(2, '2026-03-08', { gapsMissed: 2, questionsMissed: 1 }), missed(3, '2026-03-07', { questionsMissed: 1 })]
  expect(missedPassage(readings, '2026-03-09')).toBeUndefined()
  expect(missedPassage(readings, '2026-03-10')).toEqual({ id: 3, title: 'Story 3', kind: '閱讀測驗', missed: 1, unit: '題', path: 'questions', later: 0 })
  expect(missedPassage(readings.slice(0, 2), '2026-03-11')).toMatchObject({ kind: '段落填空', missed: 2, path: 'gaps' })
  expect(missedPassage(readings, '2026-03-11')).toMatchObject({ id: 3, later: 1 })
})

test('the next letter or notice is the latest unread one within what was learned', () => {
  const notice = (id: number, page: number, finished = false) => ({ ...story(id, page), translation: '停水（公告）', finished })
  const readings = [notice(1, 2), notice(2, 5), notice(3, 6, true), notice(4, 9), { ...story(5, 6), translation: '小狗（簡單）' }]
  expect(nextFromWork(readings, 6)?.id).toBe(2)
  expect(nextFromWork(readings, 1)).toBeUndefined()
})

test('after a letter or notice, another one comes before the other stories', () => {
  const notice = { ...story(1, 2), translation: '停水（公告）' }
  const others = [story(2, 5), { ...story(3, 4), translation: '搬家（內部信）' }]
  expect(storiesLike(notice, others).map(({ id }) => id)).toEqual([3, 2])
  expect(storiesLike(story(4, 1), others).map(({ id }) => id)).toEqual([2, 3])
})

test('a story lists its exercises with how many were right the first time', () => {
  const letter = { id: 4, title: 'Lift Repairs', translation: '電梯維修（公告）', page: 1, extra: true, own: false, finished: true, questionCount: 4, gapCount: 3 }
  expect(scoredExercisesIn(letter)).toBe('閱讀測驗 4 題、段落填空 3 格')
  expect(scoredExercisesIn({ ...letter, questionsRight: 0, gapsRight: null })).toBe('閱讀測驗 4 題（第一次對 0 題）、段落填空 3 格')
  expect(scoredExercisesIn({ ...letter, questionsRight: 3, gapsRight: 2 })).toBe('閱讀測驗 4 題（第一次對 3 題）、段落填空 3 格（第一次對 2 格）')
})

test('sentences from own articles and letters come first, and unread episodes stay hidden', () => {
  const readings = [story(1, 2), { ...story(2, 9), translation: '晚到（電子郵件）' }, { ...story(3, 5), translation: '停水（公告）' }, { ...story(4, 1), extra: false, own: true }, { ...story(5, 1), translation: '第九個房間 5：信（連載）' }]
  const passages = readings.map(({ id }) => ({ readingId: id, text: '', translation: '' }))
  expect(rankedPassages(passages, readings, 6).map(({ readingId }) => readingId)).toEqual([4, 2, 3, 1])
})

test('letters to write yourself are kept apart from the ones exams use', () => {
  const readings = [{ ...story(1, 9), translation: '晚到（道歉信）' }, { ...story(2, 5), translation: '停水（公告）' }, { ...story(3, 2), translation: '藥局（對話）' }]
  const shown = splitByKind(readings).flatMap(({ title, stories }) => (stories.length > 0 ? [[title, stories.map(({ id }) => id)]] : []))
  expect(shown).toEqual([['對話', [3]], ['自己要寫的信和報告', [1]], ['信件與公告', [2]]])
})

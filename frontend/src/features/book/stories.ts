import type { Word } from '@/lib/book'
import { keep, kept } from '@/lib/kept-today'
import type { Summary } from '@/lib/summary'
import { isPreparingExam } from '@/lib/target-date'
import type { ReadingTitle, StoryPassage } from './api'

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
  const stories = readings
    .filter((story) => story.extra && !story.finished && story.page <= learnedThroughPage && !isEpisode(story))
    .toSorted((a, b) => forgottenIn(b) - forgottenIn(a) || b.page - a.page || b.id - a.id)
  const episode = nextEpisode(readings)
  const comesFirst = learnedCount < fewestForLongStories ? isEasy : isPreparingExam(plan) ? isFromWork : () => false
  return [...(episode && episode.page <= learnedThroughPage ? [episode] : []), ...stories.toSorted((a, b) => Number(comesFirst(b)) - Number(comesFirst(a)))]
}

export const suggestedKey = 'suggested-story'

export function storyToRead(readings: ReadingTitle[], summary: Parameters<typeof suggestedStories>[1]) {
  const stories = suggestedStories(readings, summary)
  const upcoming: ReadingTitle | undefined = nextStory(stories, passedStories())
  if (!upcoming || isEpisode(upcoming)) return upcoming
  return stories.find(({ id }) => id === kept<number>(suggestedKey)) ?? upcoming
}

const easyEnding = '（簡單）'
export const serialTitle = '連載小說'
const serialEnding = '（連載）'
const workEnding = /（[^）]+）$/
const episodeNumber = /(\d+)：/

export function isEasy({ translation }: Pick<ReadingTitle, 'translation'>) {
  return translation.endsWith(easyEnding)
}

function isFromWork(story: ReadingTitle) {
  return !isEasy(story) && !isEpisode(story) && workEnding.test(story.translation)
}

const modelEnding = /（(道歉信|電子郵件|進度報告|回覆信|交接清單|歡迎信|婉拒信|感謝信|簡報稿|致詞|調查報告|提案)）$/

export function isModel({ translation }: Pick<ReadingTitle, 'translation'>) {
  return modelEnding.test(translation)
}

export function isDialogue({ translation }: Pick<ReadingTitle, 'translation'>) {
  return translation.endsWith('（對話）')
}

export function isEpisode({ translation }: Pick<ReadingTitle, 'translation'>) {
  return translation.endsWith(serialEnding)
}

export function episodeOf({ translation }: Pick<ReadingTitle, 'translation'>) {
  return Number(episodeNumber.exec(translation)?.[1] ?? 0)
}

export function nextEpisode(readings: ReadingTitle[]) {
  return readings.filter((story) => isEpisode(story) && !story.finished).toSorted((a, b) => episodeOf(a) - episodeOf(b))[0] as ReadingTitle | undefined
}

export function nextFromWork(readings: ReadingTitle[], learnedThroughPage: number) {
  return readings.filter((story) => isFromWork(story) && !story.finished && story.page <= learnedThroughPage).toSorted((a, b) => b.page - a.page || b.id - a.id)[0] as ReadingTitle | undefined
}

export function episodeBefore(readings: ReadingTitle[], episode: ReadingTitle) {
  return readings.find((story) => isEpisode(story) && episodeOf(story) === episodeOf(episode) - 1)
}

export function episodeAfter(readings: ReadingTitle[], episode: ReadingTitle) {
  return readings.find((story) => isEpisode(story) && episodeOf(story) === episodeOf(episode) + 1)
}

export function hasRecap({ text }: { text: string }) {
  return text.startsWith('The story so far:')
}

const episodesTodayKey = 'episodes-today'

export function episodesToday() {
  return kept<number[]>(episodesTodayKey) ?? []
}

export function rememberEpisode(episode: ReadingTitle) {
  keep(episodesTodayKey, [...new Set([...episodesToday(), episodeOf(episode)])])
}

export function shownEpisodes(readings: ReadingTitle[]) {
  const next = nextEpisode(readings)
  return readings.filter((story) => story.finished || story === next)
}

export function awaitedEpisode(readings: ReadingTitle[], learnedThroughPage: number) {
  const next = nextEpisode(readings)
  const hasStarted = readings.some((story) => isEpisode(story) && story.finished)
  return next && hasStarted && next.page > learnedThroughPage ? next : null
}

export function splitByKind(stories: ReadingTitle[]) {
  return [
    { title: serialTitle, stories: stories.filter(isEpisode).toSorted((a, b) => episodeOf(a) - episodeOf(b)) },
    { title: '簡單的短文', stories: stories.filter(isEasy) },
    { title: '對話', note: '可以先用聽的', stories: stories.filter(isDialogue) },
    { title: '自己要寫的信和報告', note: '道歉、催款、請假，改幾個字就能用', stories: stories.filter(isModel), isModel: true, isForWork: true },
    { title: '信件與公告', note: '工作會用，考試常考', stories: stories.filter((story) => isFromWork(story) && !isDialogue(story) && !isModel(story)), isForWork: true },
    { title: '延伸短文', stories: stories.filter((story) => !isEasy(story) && !isFromWork(story) && !isEpisode(story)) },
  ]
}

export function exercisesIn({ questionCount = 0, gapCount = 0 }: Pick<ReadingTitle, 'questionCount' | 'gapCount'>) {
  return [questionCount > 0 && `閱讀測驗 ${questionCount} 題`, gapCount > 0 && `段落填空 ${gapCount} 格`].filter(Boolean).join('、')
}

const fewestShared = 2

export function storySharedBy(words: Pick<Word, 'headword' | 'story' | 'storyIds'>[], readings: ReadingTitle[], learnedThroughPage: number) {
  const readable = readings.filter(({ extra, page }) => extra && page <= learnedThroughPage).toSorted((a, b) => Number(a.finished) - Number(b.finished))
  const shared = readable.map((story) => ({ story, headwords: [...new Set(words.filter((word) => word.story?.readingId === story.id || word.storyIds?.includes(story.id)).map(({ headword }) => headword))] }))
  const best = shared.reduce<(typeof shared)[number] | null>((most, next) => (next.headwords.length > (most?.headwords.length ?? 0) ? next : most), null)
  return best && best.headwords.length >= fewestShared ? best : null
}

export function storiesLike(finished: ReadingTitle, stories: ReadingTitle[]) {
  return isFromWork(finished) ? stories.toSorted((a, b) => Number(isFromWork(b)) - Number(isFromWork(a))) : stories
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
  return readings.filter((story) => story.finished || !isEpisode(story)).filter(({ title, translation }) => ` ${title.toLowerCase()}`.includes(` ${typed}`) || translation.includes(typed))
}

const workTopics = ['商業', '工作', '職場', '上班', '公司', '商務', '辦公室', 'business', 'work', 'office']

export function storyKindsNamed(readings: ReadingTitle[], text: string) {
  if (!workTopics.includes(text.trim().toLowerCase())) return []
  return splitByKind(readings.filter(({ extra }) => extra)).filter(({ stories, isForWork }) => isForWork && stories.length > 0)
}

export function rankedPassages(passages: StoryPassage[], readings: ReadingTitle[], learnedThroughPage: number) {
  const byID = new Map(readings.map((story) => [story.id, story]))
  const rank = (story: ReadingTitle) => (story.own ? 0 : isModel(story) ? 1 : isFromWork(story) && !isDialogue(story) ? 2 : 3) + (story.own || story.page <= learnedThroughPage ? 0 : isModel(story) ? 0 : 4)
  return passages
    .flatMap((passage) => {
      const story = byID.get(passage.readingId)
      return story && (story.finished || !isEpisode(story)) ? [{ ...passage, story }] : []
    })
    .toSorted((a, b) => rank(a.story) - rank(b.story) || a.story.page - b.story.page)
}

export const daysBeforeRedoing = 3
const dayMs = 86_400_000

export type MissedPassage = { id: number; title: string; kind: string; missed: number; unit: string; path: string; later: number }

export function missedPassage(readings: ReadingTitle[], today: string): MissedPassage | undefined {
  const [longest, ...later] = readings
    .flatMap((reading) => (reading.missedOn && Date.parse(today) - Date.parse(reading.missedOn) >= daysBeforeRedoing * dayMs ? [{ ...reading, missedOn: reading.missedOn }] : []))
    .toSorted((a, b) => a.missedOn.localeCompare(b.missedOn))
  if (!longest) return undefined
  const { id, title, gapsMissed = 0, questionsMissed = 0 } = longest
  return gapsMissed > 0
    ? { id, title, kind: '段落填空', missed: gapsMissed, unit: '格', path: 'gaps', later: later.length }
    : { id, title, kind: '閱讀測驗', missed: questionsMissed, unit: '題', path: 'questions', later: later.length }
}

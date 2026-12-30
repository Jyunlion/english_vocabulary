import { studyDay } from '@/lib/kept-today'
import { wordsPerMinute } from './reading-clock'
import type { ReadingTitle } from './api'

const comparedStories = 10
const fewestTimed = 5
const roundedTo = 10

export function finishedDay({ finishedAt }: Pick<ReadingTitle, 'finishedAt'>) {
  return finishedAt ? studyDay(new Date(finishedAt)) : ''
}

export function latestFirst(readings: ReadingTitle[]) {
  return readings.toSorted((a, b) => (b.finishedAt ?? '').localeCompare(a.finishedAt ?? ''))
}

export function finishedIn(readings: ReadingTitle[], period: string) {
  return latestFirst(readings.filter((reading) => reading.finished && finishedDay(reading).startsWith(period))).toReversed()
}

export function wordsIn(readings: ReadingTitle[]) {
  return about(readings.reduce((sum, { wordCount = 0 }) => sum + wordCount, 0))
}

function about(count: number) {
  return Math.round(count / roundedTo) * roundedTo
}

export function roundedWords({ wordCount = 0 }: Pick<ReadingTitle, 'wordCount'>) {
  return wordCount > 0 ? Math.max(roundedTo, about(wordCount)) : 0
}

const longestOfSteps = [120, 200]

export function lengthStep(words: number) {
  return 1 + longestOfSteps.filter((longest) => words > longest).length
}

function lengthOf(reading: Pick<ReadingTitle, 'wordCount'>) {
  const words = roundedWords(reading)
  return words > 0 ? `約 ${words} 字` : ''
}

export function detailsOf(reading: ReadingTitle, exercises: string) {
  return [lengthOf(reading), exercises && `有${exercises}`].filter(Boolean).join('，')
}

const longestInSeconds = 90

function timeSpent(seconds: number) {
  return seconds < longestInSeconds ? { count: seconds, name: '秒' } : { count: Math.round(seconds / 30) / 2, name: '分鐘' }
}

export function describeReadingTime({ wordCount = 0, readSeconds }: Pick<ReadingTitle, 'wordCount' | 'readSeconds'>) {
  if (!readSeconds || wordCount === 0) return null
  const { count, name } = timeSpent(readSeconds)
  return `約 ${about(wordCount)} 字，讀了大約 ${count} ${name}，每分鐘約 ${wordsPerMinute(wordCount, readSeconds)} 字。`
}

function middleOf(speeds: number[]) {
  const sorted = speeds.toSorted((a, b) => a - b)
  return Math.round((sorted[Math.floor((sorted.length - 1) / 2)] + sorted[Math.ceil((sorted.length - 1) / 2)]) / 2)
}

export function readingSpeed(readings: ReadingTitle[]) {
  const speeds = latestFirst(readings).flatMap(({ finished, wordCount = 0, readSeconds }) => (finished && readSeconds && wordCount > 0 ? [wordsPerMinute(wordCount, readSeconds)] : []))
  if (speeds.length < fewestTimed) return null
  const before = speeds.slice(comparedStories, 2 * comparedStories)
  return { now: middleOf(speeds.slice(0, comparedStories)), ...(before.length >= fewestTimed && { before: middleOf(before) }) }
}

export function readingFigures({ wordCount = 0, readSeconds }: Pick<ReadingTitle, 'wordCount' | 'readSeconds'>) {
  if (!readSeconds) return []
  return [
    { count: about(wordCount), name: '字' },
    timeSpent(readSeconds),
    { count: wordsPerMinute(wordCount, readSeconds), name: '字／分鐘' },
  ]
}

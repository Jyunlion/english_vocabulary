import { useQuery } from '@tanstack/react-query'
import { api } from '@/lib/api'
import type { Related } from '@/lib/book'
import { byCloseness, chineseCharacters, closestMeaning } from '@/lib/similar-meanings'
import { allowedTypos, typosBetween } from '@/lib/typos'
import { copyKeeper, copySavedOn, forgetCopies, forgetCopy, offlineCopyPath as path, saveCopy, savedCopy, withFallback } from '@/lib/copies'
import { baseForms } from '@/lib/glosses'
import { studyDay } from '@/lib/kept-today'
import { wholeWord } from '@/lib/word-forms'
import { placeIn, wordsAt } from './place'
import { isEpisode } from './stories'
import type { UsingParagraph } from './using-sentences'
import type { Reading, SearchResult, SearchResults, SectionDetail, SectionProgress, StudiedWord } from './api'

type OfflineWord = SearchResult
type OfflineReading = Reading & { wordIds: number[] }
export type OfflineCopy = { content?: string; words: OfflineWord[]; readings: OfflineReading[] }
type WordProgress = Pick<OfflineWord, 'id' | 'status' | 'known' | 'dueInDays' | 'firstTomorrow' | 'mixUps' | 'learnedElsewhere'>
type ReadingProgress = Pick<OfflineReading, 'id' | 'finished' | 'gapsRight' | 'questionsRight' | 'gapsMissed' | 'questionsMissed' | 'missedOn' | 'finishedAt' | 'readSeconds' | 'liked'>
type OfflineProgress = { content: string; progress: { words: WordProgress[]; readings: ReadingProgress[] } }

const listPaths = ['/sections', '/affixes', '/learned', '/related-terms', '/beyond-words', '/split-words', '/history', '/saved-words', '/kept-sentences', '/exam-results']
const mostResults = 100
const mostSimilar = 5
const sharedOpening = 3
const shortestPhrase = 5

export function useOfflineCopy(isReady: boolean) {
  useQuery({
    queryKey: ['offline-copy', studyDay()],
    queryFn: keepOfflineCopy,
    enabled: isReady,
    staleTime: Infinity,
    retry: false,
  })
}

async function keepOfflineCopy() {
  const today = studyDay()
  if ((await copySavedOn(path)) === today) return today
  const keepCopy = copyKeeper()
  const copy = await freshCopy()
  await Promise.all(listPaths.map(async (list) => {
    if ((await copySavedOn(list)) !== today) await keepCopy(list, await api(list), today)
  }))
  await keepCopy(path, copy, today)
  return today
}

export async function renewOfflineCopy() {
  const keepCopy = copyKeeper()
  const copy = await freshCopy()
  await keepCopy(path, copy).catch(() => undefined)
  return copy
}

export function replaceCopies() {
  void forgetCopies().then(keepOfflineCopy).catch(() => undefined)
}

export async function replaceReadingCopy(id: number) {
  await forgetCopy(`/readings/${id}`)
  const copy = await savedCopy<OfflineCopy>(path)
  if (copy) await saveCopy(path, { ...copy, content: undefined, readings: copy.readings.filter((reading) => reading.id !== id) }, (await copySavedOn(path)) ?? undefined)
  void renewOfflineCopy().catch(() => undefined)
}

async function freshCopy(): Promise<OfflineCopy> {
  const saved = await savedCopy<OfflineCopy>(path).catch(() => undefined)
  if (!saved?.content) return api<OfflineCopy>(path)
  const fresh = await api<OfflineCopy | OfflineProgress>(`${path}?content=${saved.content}`)
  return 'progress' in fresh ? withProgress(saved, fresh.progress) : fresh
}

export function withProgress(copy: OfflineCopy, progress: OfflineProgress['progress']): OfflineCopy {
  const words = new Map(progress.words.map((word) => [word.id, word]))
  const readings = new Map(progress.readings.map((reading) => [reading.id, reading]))
  return {
    ...copy,
    words: copy.words.map((word) => ({ ...word, firstTomorrow: undefined, mixUps: undefined, learnedElsewhere: undefined, ...words.get(word.id) })),
    readings: copy.readings.map((reading) => ({ ...reading, ...readings.get(reading.id) })),
  }
}

export async function everyWord(isEnough: (words: StudiedWord[]) => boolean): Promise<StudiedWord[]> {
  const saved = () => savedCopy<OfflineCopy>(path)
  if ('caches' in window) {
    const copy = await withFallback(keepOfflineCopy().then(saved), saved)
    if (copy && isEnough(copy.words)) return copy.words
  }
  return (await withFallback(renewOfflineCopy(), saved)).words
}

export async function offlineWords() {
  return (await savedCopy<OfflineCopy>(path))?.words
}

export async function offlineReading(id: string) {
  const copy = await savedCopy<OfflineCopy>(path)
  return copy?.readings.find((reading) => String(reading.id) === id)
}

export async function offlineReadingWords(id: string) {
  const copy = await savedCopy<OfflineCopy>(path)
  const reading = copy?.readings.find((candidate) => String(candidate.id) === id)
  if (!copy || !reading) return undefined
  const words = new Map(copy.words.map((word) => [word.id, word]))
  return { words: reading.wordIds.flatMap((wordId) => words.get(wordId) ?? []) }
}

export async function offlineSearch(text: string): Promise<SearchResults | undefined> {
  const copy = await savedCopy<OfflineCopy>(path)
  if (!copy) return undefined
  const words = searchWords(copy.words, text)
  if (words.length > 0 || placeIn(text)) return { words, similar: false }
  const similar = similarWords(copy.words, text)
  return { words: similar, similar: similar.length > 0 }
}

export async function offlineSection(id: string): Promise<SectionDetail | undefined> {
  const copy = await savedCopy<OfflineCopy>(path)
  const listed = await savedCopy<{ sections: SectionProgress[] }>('/sections')
  const section = listed?.sections.find((candidate) => String(candidate.id) === id)
  return copy && section && { ...section, words: copy.words.filter(({ sectionId }) => sectionId === section.id) }
}

export function searchWords(words: SearchResult[], text: string) {
  const place = placeIn(text)
  if (place) return wordsAt(words, place)
  const typed = text.toLowerCase()
  const forms = [typed, ...baseForms(typed)]
  return words
    .map((word) => ({ word, rank: rankOf(word, typed, forms) }))
    .filter(({ rank }) => rank > 0)
    .sort((a, b) => a.rank - b.rank || a.word.headword.localeCompare(b.word.headword, 'en') || a.word.id - b.word.id)
    .slice(0, mostResults)
    .map(({ word }) => ({ ...word, via: viaRelated(word, typed, forms) }))
}

function withSimilarMeanings(words: SearchResult[], text: string) {
  return words
    .flatMap((word) => {
      const closeness = closestMeaning(word.senses.map(({ meaning }) => meaning), text)
      return closeness ? [{ word, closeness }] : []
    })
    .sort((a, b) => byCloseness(a.closeness, b.closeness) || a.word.headword.localeCompare(b.word.headword, 'en') || a.word.id - b.word.id)
    .slice(0, mostSimilar)
    .map(({ word }) => word)
}

export function similarWords(words: SearchResult[], text: string) {
  if (chineseCharacters(text).size > 0) return withSimilarMeanings(words, text)
  const typed = text.toLowerCase()
  const allowed = allowedTypos(typed)
  return words
    .map((word) => ({ word, typos: Math.min(...recognizableForms(word).map((form) => typosBetween(typed, form))) }))
    .filter(({ typos }) => allowed > 0 && typos <= allowed)
    .sort((a, b) => a.typos - b.typos || a.word.headword.localeCompare(b.word.headword, 'en') || a.word.id - b.word.id)
    .slice(0, mostSimilar)
    .map(({ word }) => word)
}

function recognizableForms({ headword, related }: SearchResult) {
  const name = headword.toLowerCase()
  const terms = (related ?? []).filter(({ relation }) => relation === 'derivative').map(({ term }) => term.toLowerCase())
  return [name, ...terms.filter((term) => term.startsWith(name.slice(0, sharedOpening)))]
}

const mostUsingParagraphs = 4

export function paragraphsUsing(readings: Pick<OfflineReading, 'id' | 'title' | 'translation' | 'own' | 'finished' | 'page' | 'paragraphs'>[], forms: string[]): UsingParagraph[] {
  return readings
    .filter((reading) => reading.finished || !isEpisode(reading))
    .toSorted((a, b) => Number(b.own) - Number(a.own) || Number(b.finished) - Number(a.finished) || a.page - b.page || a.id - b.id)
    .flatMap(({ id, title, paragraphs }) => {
      const used = paragraphs.find(({ text }) => wholeWord(forms).test(text))
      return used ? [{ readingId: id, title, text: used.text, translation: used.translation ?? '' }] : []
    })
    .slice(0, mostUsingParagraphs)
}

export function exampleWith({ examples }: Pick<StudiedWord, 'examples'>, typed: string) {
  return (examples ?? []).find(({ text }) => hasPhrase([text], typed.toLowerCase()))?.text
}

function hasPhrase(texts: string[], typed: string) {
  const phrase = withStraightQuotes(typed.trim())
  return phrase.length >= shortestPhrase && /[ -]/.test(phrase) && texts.some((text) => withStraightQuotes(text.toLowerCase()).includes(phrase))
}

function withStraightQuotes(text: string) {
  return text.replaceAll('’', "'")
}

function rankOf({ headword, senses, related, note, examples, pattern, collocation }: SearchResult, typed: string, forms: string[]) {
  const name = headword.toLowerCase()
  const terms = (related ?? []).map(({ term }) => term.toLowerCase())
  const phrases = [...(examples ?? []).map(({ text }) => text), pattern?.phrase ?? '', collocation?.phrase ?? '']
  const matches = [
    name === typed,
    forms.includes(name),
    terms.some((term) => forms.includes(term)),
    name.startsWith(typed),
    name.includes(typed),
    terms.some((term) => hasWordStarting(term, typed)),
    senses.some(({ meaning }) => meaning.split(/[；，、]/).includes(typed)),
    senses.some(({ meaning }) => meaning.includes(typed)),
    (related ?? []).some(({ meaning }) => meaning.includes(typed)),
    note.toLowerCase().includes(typed),
    hasPhrase(phrases, typed),
  ]
  return matches.indexOf(true) + 1
}

function viaRelated({ headword, senses, related }: SearchResult, typed: string, forms: string[]): Related | null {
  const name = headword.toLowerCase()
  if (forms.includes(name)) return null
  const exact = related?.find(({ term }) => forms.includes(term.toLowerCase()))
  if (exact) return exact
  if (name.includes(typed)) return null
  const started = related?.find(({ term }) => hasWordStarting(term.toLowerCase(), typed))
  if (started) return started
  if (senses.some(({ meaning }) => meaning.includes(typed))) return null
  return related?.find(({ meaning }) => meaning.includes(typed)) ?? null
}

function hasWordStarting(term: string, typed: string) {
  return ` ${term}`.includes(` ${typed}`)
}

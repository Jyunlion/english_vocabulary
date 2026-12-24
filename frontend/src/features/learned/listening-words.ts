import type { StudiedWord } from '@/features/book/api'
import { allLearned, type Learned } from './api'
import { heardSentence } from './heard-sentence'
import { practiceLeft, shuffled, wordIdsIn } from './kept-practice'

export const listeningKey = 'listening'
const mostAtOnce = 20

function withSentences(learned: Learned) {
  return [...new Map(allLearned(learned).filter(heardSentence).map((word) => [word.id, word])).values()]
}

export function listeningCount(learned: Learned) {
  return Math.min(withSentences(learned).length, mostAtOnce)
}

export function listeningWords(learned: Learned, showsFinished = false): StudiedWord[] {
  const words = withSentences(learned)
  const startedIds = practiceLeft(listeningKey) > 0 || showsFinished ? wordIdsIn(listeningKey) : []
  const started = words.filter(({ id }) => startedIds.includes(id))
  return started.length > 0 ? started : shuffled(words).slice(0, mostAtOnce)
}

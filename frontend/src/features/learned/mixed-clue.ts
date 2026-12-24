import type { StudiedWord } from '@/features/book/api'
import { studyDay } from '@/lib/kept-today'
import type { SingleClue } from './kept-practice'
import { fillIn } from './meaning-options'

const msPerDay = 86_400_000

export function mixedClue(word: StudiedWord, isMissed: boolean, day = studyDay()): SingleClue {
  const clues: SingleClue[] = ['word']
  if (word.options) clues.push('choice')
  if (fillIn(word)) clues.push('fill-in')
  if (word.pattern) clues.push('preposition')
  if (word.collocation) clues.push('collocation')
  if (word.wordForm) clues.push('word-form')
  if (word.newSentence) clues.push('new-sentence')
  const turn = word.id + Date.parse(day) / msPerDay + (isMissed ? 1 : 0)
  return clues[turn % clues.length]
}

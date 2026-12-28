import type { Paragraph, StudiedWord } from '@/features/book/api'
import { splitByFocus } from '@/lib/book'
import { baseForms } from '@/lib/glosses'
import { keep, kept } from '@/lib/kept-today'
import { sentences } from '@/lib/use-read-aloud'
import { createUUID } from '@/lib/uuid'
import { emptyPlaces } from './blanks'
import { shuffled } from './kept-practice'
import { sharesMeaning } from './meaning-options'

type Filled = { word: StudiedWord; form: string }
type Marked = Filled & { paragraph: number; sentence: number }
type BankWord = { id: number; form: string }
export type Cloze = { blanks: Marked[]; bank: BankWord[] }
export type Attempt = { blanks: number[]; bank: number[]; answers: (number | null)[]; answerIds: string[]; checked: boolean; isScheduled?: boolean; isAgain?: boolean }
type AllAttempts = Record<string, Attempt>

const storageKey = 'word-bank-clozes'
const fewestBlanks = 5
const fewestInOwnArticle = 3
const mostBlanks = 8
const mostPerParagraph = 2
const extraWords = 2
const mostDraws = 20
const lowercaseWord = /^[a-z-]+$/

function markedWords(paragraphs: Paragraph[], words: StudiedWord[]): Marked[] {
  const spelled = new Map(words.toSorted((a, b) => Number(isLearned(a)) - Number(isLearned(b))).map((word) => [word.headword.toLowerCase(), word]))
  const wordOf = (form: string) => [form, ...baseForms(form)].flatMap((base) => spelled.get(base) ?? []).at(0)
  const used = formsIn(paragraphs).flatMap((form) => wordOf(form) ?? [])
  return paragraphs.flatMap(({ text, focus }, paragraph) =>
    sentences(text).flatMap((part, sentence) =>
      splitByFocus({ text: part, focus }).flatMap(({ text: form, isFocus }) => {
        const word = isFocus && lowercaseWord.test(form) ? wordOf(form) : undefined
        return word && used.filter((other) => other === word).length === 1 ? [{ word, form, paragraph, sentence }] : []
      }),
    ),
  )
}

function formsIn(paragraphs: Paragraph[]) {
  return paragraphs.flatMap(({ text }) => text.toLowerCase().match(/[a-z]+(?:-[a-z]+)*/g) ?? [])
}

export function fewestBlanksIn({ own }: { own: boolean }) {
  return own ? fewestInOwnArticle : fewestBlanks
}

export function drawCloze(paragraphs: Paragraph[], words: StudiedWord[], others: StudiedWord[] = [], fewest = fewestBlanks): Cloze | null {
  const marked = markedWords(paragraphs, words)
  const learned = marked.filter(({ word }) => isLearned(word))
  const mostPossible = Math.min(mostBlanks, learned.length)
  let blanks: Marked[] = []
  for (let draw = 0; draw < mostDraws && blanks.length < mostPossible; draw += 1) {
    const drawn = drawBlanks(learned)
    if (drawn.length > blanks.length) blanks = drawn
  }
  if (blanks.length < fewest) return null
  const ordered = marked.filter((candidate) => blanks.includes(candidate))
  const extras = extraWordsFor(ordered, paragraphs, others)
  return { blanks: ordered, bank: shuffled([...ordered, ...extras].map(({ word, form }) => ({ id: word.id, form }))) }
}

function drawBlanks(learned: Marked[]) {
  const blanks: Marked[] = []
  const paragraphs = shuffled([...new Set(learned.map(({ paragraph }) => paragraph))])
  for (let round = 0; round < mostPerParagraph; round += 1) {
    for (const paragraph of paragraphs) {
      if (blanks.length === mostBlanks) return blanks
      const possible = learned.filter(
        (candidate) =>
          candidate.paragraph === paragraph &&
          !blanks.some((blank) => blank.paragraph === paragraph && blank.sentence === candidate.sentence) &&
          !isAlike(candidate.word, blanks.map(({ word }) => word)),
      )
      const next = leastLike(blanks, possible)
      if (next) blanks.push(next)
    }
  }
  return blanks
}

function extraWordsFor(blanks: Marked[], paragraphs: Paragraph[], others: StudiedWord[]) {
  const inText = new Set(formsIn(paragraphs).flatMap((form) => [form, ...baseForms(form)]))
  const kinds = new Set(blanks.map(kindOf))
  const possible = others
    .filter((word) => isLearned(word) && lowercaseWord.test(word.headword) && !inText.has(word.headword))
    .map((word) => ({ word, form: word.headword }))
    .filter((candidate) => kinds.has(kindOf(candidate)))
  const bank: Filled[] = [...blanks]
  while (bank.length < blanks.length + extraWords) {
    const words = bank.map(({ word }) => word)
    const next = leastLike(bank, possible.filter(({ word }) => !isAlike(word, words)))
    if (!next) break
    bank.push(next)
  }
  return bank.slice(blanks.length)
}

function leastLike<T extends Filled>(chosen: Filled[], possible: T[]) {
  const timesChosen = (candidate: T) => chosen.filter((other) => kindOf(other) === kindOf(candidate)).length
  return shuffled(possible).toSorted((a, b) => timesChosen(a) - timesChosen(b)).at(0)
}

function kindOf({ word, form }: Filled) {
  const ending = form === word.headword.toLowerCase() ? '' : form.slice(-2)
  return `${word.senses.at(0)?.partOfSpeech}${ending}`
}

function isLearned({ status }: StudiedWord) {
  return status !== 'new'
}

function isAlike(word: StudiedWord, words: StudiedWord[]) {
  return word.senses.some(({ meaning }) => sharesMeaning(meaning, words)) || words.some((other) => isSynonym(word, other) || isSynonym(other, word))
}

function isSynonym({ related }: StudiedWord, { headword }: StudiedWord) {
  return (related ?? []).some(({ relation, term }) => relation === 'synonym' && term.toLowerCase() === headword.toLowerCase())
}

export function startAttempt({ blanks, bank }: Cloze): Attempt {
  return {
    blanks: blanks.map(({ word }) => word.id),
    bank: bank.map(({ id }) => id),
    answers: blanks.map(() => null),
    answerIds: blanks.map(() => createUUID()),
    checked: false,
  }
}

export function clozeOf({ blanks: blankIds, bank }: Attempt, paragraphs: Paragraph[], words: StudiedWord[], others: StudiedWord[] = []): Cloze | null {
  const blanks = markedWords(paragraphs, words).filter(({ word }) => blankIds.includes(word.id))
  if (blanks.length < blankIds.length) return null
  const forms = new Map([...others.map(({ id, headword }) => [id, headword] as const), ...blanks.map(({ word, form }) => [word.id, form] as const)])
  return { blanks, bank: bank.flatMap((id) => (forms.has(id) ? { id, form: forms.get(id)! } : [])) }
}

export function fill(attempt: Attempt, blank: number, wordId: number | null): Attempt {
  const answers = attempt.answers.map((answer, index) => (index === blank ? wordId : answer === wordId ? null : answer))
  return { ...attempt, answers }
}

function stored() {
  return kept<AllAttempts>(storageKey) ?? {}
}

export function keptCloze(readingId: number): Attempt | null {
  return stored()[readingId] ?? null
}

export function forgetCloze(readingId: number) {
  keep(storageKey, Object.fromEntries(Object.entries(stored()).filter(([id]) => Number(id) !== readingId)))
}

export function startedClozes() {
  return Object.entries(stored()).flatMap(([readingId, { answers, checked, isAgain }]) => {
    const left = emptyPlaces(answers).length
    return !isAgain && !checked && left < answers.length ? [{ readingId: Number(readingId), left }] : []
  })
}

export function keepCloze(readingId: number, attempt: Attempt) {
  keep(storageKey, { ...stored(), [readingId]: attempt })
}

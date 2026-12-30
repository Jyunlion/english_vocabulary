import type { StudiedWord } from '@/features/book/api'
import { hideArticle, shortMeaning, splitByFocus, withoutSpellings, type Marked } from '@/lib/book'
import { breakdownOf } from '@/lib/breakdown'
import { useSamples } from './use-samples'

export type Gapped = (string | null)[]
export type ClueExamples = {
  spelling: string
  meaning: string
  partMeanings: string[]
  origin: string | null
  sentence: Gapped
  newSentence: Gapped
  preposition: Gapped
  collocation: Gapped
  wordForm: Gapped
}

const fewestToTakeFrom = 4
const wordsBeforeGap = 2
const wordsAfterGap = 2
const more = '…'

const plainSpelling = 'apple'
const plainMeaning = { meaning: '返回', partMeanings: ['回', '轉'], origin: null }
const plainRelated = { meaning: '快樂', partMeanings: [], origin: 'happy' }
const plainAffix = 're-'
const plainSentence: Gapped = ['I', 'ate', 'an', null, more]
const plainNewSentence: Gapped = ['She', 'has', 'two', null, more]
const plainWordForm: Gapped = ['He', 'runs', null, '.']

const sampled = (sample: string): Gapped => sample.split(' ').map((piece) => (piece === '___' ? null : piece))

export function clueExamples(pending: StudiedWord[]): ClueExamples {
  const words = pending.length < fewestToTakeFrom ? [] : pending
  const askedLate = words.slice(Math.floor(words.length / 2))
  const taken = new Set<StudiedWord>()

  function take<Shown>(from: StudiedWord[], show: (word: StudiedWord) => Shown | null, lengthOf: (shown: Shown) => number) {
    const candidates = from.flatMap((word) => {
      const shown = taken.has(word) ? null : show(word)
      return shown === null ? [] : [{ word, shown }]
    })
    const shortest = candidates.toSorted((a, b) => lengthOf(a.shown) - lengthOf(b.shown)).at(0)
    if (shortest) taken.add(shortest.word)
    return shortest?.shown ?? null
  }

  const takeSentence = (sentenceOf: (word: StudiedWord) => Marked | null | undefined) => take(words, (word) => aroundGap(sentenceOf(word)), textLength)

  const spelling = take(askedLate, ({ headword }) => headword, ({ length }) => length)
  const meant = take(askedLate, meaningSide, ({ meaning }) => meaning.length) ?? (pending.some(({ relatedTo }) => relatedTo) ? plainRelated : plainMeaning)
  return {
    spelling: spelling ?? (pending.some(({ listedAffix }) => listedAffix) ? plainAffix : plainSpelling),
    ...meant,
    sentence: takeSentence(({ examples }) => examples.find(({ focus }) => focus?.length)) ?? plainSentence,
    newSentence: takeSentence(({ newSentence }) => newSentence) ?? plainNewSentence,
    preposition: takeSentence(({ pattern }) => pattern && { text: pattern.phrase, focus: pattern.focus }) ?? sampled(useSamples.preposition),
    collocation: takeSentence(({ collocation }) => collocation && { text: collocation.phrase, focus: collocation.focus }) ?? sampled(useSamples.collocation),
    wordForm: takeSentence(({ wordForm }) => wordForm) ?? plainWordForm,
  }
}

function meaningSide(word: StudiedWord) {
  const { senses, relatedTo } = word
  const meaning = withoutSpellings(shortMeaning(senses)).split('；')[0]
  return { meaning, partMeanings: breakdownOf(word).parts.map(({ meaning, translation }) => translation ?? meaning), origin: relatedTo?.headword ?? null }
}

export function aroundGap(sentence: Marked | null | undefined): Gapped | null {
  if (!sentence) return null
  const pieces = splitByFocus(sentence)
  const words = pieces.flatMap(({ text, isFocus }, index): Gapped => {
    if (isFocus) return [null]
    return (pieces[index + 1]?.isFocus ? hideArticle(text) : text).split(/\s+/).filter(Boolean)
  })
  const gap = words.indexOf(null)
  if (gap < 0) return null
  const start = Math.max(0, gap - wordsBeforeGap)
  const end = gap + 1 + wordsAfterGap
  return [...(start > 0 ? [more] : []), ...words.slice(start, end), ...(end < words.length ? [more] : [])]
}

function textLength(gapped: Gapped) {
  return gapped.join(' ').length
}

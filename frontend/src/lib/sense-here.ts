import { sentences } from '@/lib/use-read-aloud'

export type Passage = { text: string; translation?: string; senses?: Record<string, string> }

const chineseSentence = /[^。！？]+[。！？]+[」』）]*/g
const asides = /（[^）]*）/g
const wordEnding = /[的地]$/
const withoutClearSense = ['to', 'one', 'no', 'for', 'with', 'by', 'being']

export function sensesOf(meaning: string) {
  return meaning.match(/(?:（[^）]*）|[^；])+/g) ?? []
}

function translationOf(sentence: string, { text, translation = '' }: Passage) {
  const originals = sentences(text)
  const translated = translation.match(chineseSentence) ?? [translation]
  const at = originals.indexOf(sentence)
  if (at < 0) return { translation, isExact: false }
  if (originals.length === translated.length) return { translation: translated[at], isExact: true }
  const position = translated.length / originals.length
  const nearby = translated.slice(Math.max(0, Math.floor(at * position) - 1), Math.ceil((at + 1) * position) + 1)
  return { translation: nearby.join(''), isExact: false }
}

export function senseHere(word: string, meaning: string, passage: Passage) {
  const chosen = passage.senses?.[word.toLowerCase()]
  if (chosen) return chosen
  const senses = sensesOf(meaning)
  if (senses.length < 2 || withoutClearSense.includes(word.toLowerCase())) return null
  const { translation, isExact } = translationOf(sentenceWith(passage.text, word), passage)
  const saysSense = (minLength: number) => (sense: string) => wordingsOf(sense).some((wording) => wording.length >= minLength && translation.includes(wording))
  const clear = senses.filter(saysSense(2))
  const found = clear.length === 0 && isExact ? senses.filter(saysSense(1)) : clear
  return found.length === 1 ? found[0] : null
}

export function translatedSentences(passage: Passage) {
  return [...new Set(sentences(passage.text))].map((text) => {
    const { translation, isExact } = translationOf(text, passage)
    return { text, translation: isExact ? translation.trim() : (passage.translation ?? '') }
  })
}

export function sentenceWith(text: string, word: string) {
  return sentences(text).find((sentence) => sentence.split(/[^A-Za-z’'-]+/).includes(word)) ?? ''
}

export function withoutLoneQuotes(sentence: string) {
  const opened = sentence.split('“').length
  const closed = sentence.split('”').length
  if (opened > closed) return sentence.replace(/^“/, '')
  return opened < closed ? sentence.replace(/”$/, '') : sentence
}

function wordingsOf(sense: string) {
  return sense.replace(asides, '').split(/[，、]/).map((wording) => wording.replace(wordEnding, ''))
}

import { chineseCharacters } from './similar-meanings'

const fewestCharacters = 2
const mostListed = 5
const inflected = /[a-z] 的/

export function commonWordsMeaning(glosses: Record<string, string>, typed: string) {
  const text = typed.trim()
  if (chineseCharacters(text).size < fewestCharacters) return []
  return Object.entries(glosses)
    .flatMap(([word, meaning]) => {
      if (!meaning.includes(text) || inflected.test(meaning)) return []
      const senses = meaning.split(/[；，、]/).map((sense) => sense.trim())
      const closest = Math.min(...senses.filter((sense) => sense.includes(text)).map((sense) => sense.length))
      return Number.isFinite(closest) ? [{ word, extra: closest - text.length, senses: senses.length }] : []
    })
    .toSorted((a, b) => a.extra - b.extra || a.senses - b.senses || a.word.length - b.word.length || a.word.localeCompare(b.word))
    .slice(0, mostListed)
    .map(({ word }) => word)
}

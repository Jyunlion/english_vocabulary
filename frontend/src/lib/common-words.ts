import { chineseCharacters } from './similar-meanings'

const fewestCharacters = 2
const mostListed = 5
const inflected = /[a-z] 的/

export function commonWordsMeaning(glosses: Record<string, string>, typed: string) {
  const text = typed.trim()
  if (chineseCharacters(text).size < fewestCharacters) return []
  const named = wordsWithSense(glosses, text, (sense) => sense.includes(text))
  return named.length > 0 ? named : wordsWithSense(glosses, text, (sense) => isShortFor(text, sense))
}

function isShortFor(text: string, sense: string) {
  if (sense.length !== text.length * 2 || sense[0] !== text[0]) return false
  let next = 0
  for (const character of sense) if (character === text[next]) next++
  return next === text.length
}

function wordsWithSense(glosses: Record<string, string>, text: string, matches: (sense: string) => boolean) {
  return Object.entries(glosses)
    .flatMap(([word, meaning]) => {
      if (inflected.test(meaning)) return []
      const senses = meaning.split(/[；，、]/).map((sense) => sense.trim())
      const closest = Math.min(...senses.filter(matches).map((sense) => sense.length))
      return Number.isFinite(closest) ? [{ word, extra: closest - text.length, senses: senses.length }] : []
    })
    .toSorted((a, b) => a.extra - b.extra || a.senses - b.senses || a.word.length - b.word.length || a.word.localeCompare(b.word))
    .slice(0, mostListed)
    .map(({ word }) => word)
}

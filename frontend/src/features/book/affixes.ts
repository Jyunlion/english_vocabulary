import type { ListedAffix } from './api'

const shortestMeaning = 3
const oftenForgottenTimes = 3

export const letterId = (letter: string) => `letter-${letter}`

export type AffixFilter = 'all' | 'learned' | 'forgotten'

export function filterAffixes(affixes: ListedAffix[], filter: AffixFilter) {
  if (filter === 'learned') return affixes.filter(({ learned }) => learned)
  if (filter === 'forgotten') return affixes.filter(({ timesForgotten }) => timesForgotten >= oftenForgottenTimes).sort((a, b) => b.timesForgotten - a.timesForgotten)
  return affixes
}

export function byFirstLetter(affixes: ListedAffix[]) {
  const groups = new Map<string, ListedAffix[]>()
  for (const affix of affixes) {
    const letter = affix.affix.charAt(0).toUpperCase()
    groups.set(letter, [...(groups.get(letter) ?? []), affix])
  }
  return [...groups].map(([letter, group]) => ({ letter, affixes: group })).sort((a, b) => a.letter.localeCompare(b.letter))
}

export function currentLetter(headings: { letter: string; top: number }[], edge: number) {
  return (headings.findLast(({ top }) => top <= edge) ?? headings[0])?.letter
}

export function matchingAffixes(affixes: ListedAffix[], text: string) {
  const typed = text.trim().toLowerCase().replaceAll('-', '')
  if (typed === '') return affixes
  return affixes.filter(({ affix, variants, meaning, translation, sample }) => {
    const spellings = [affix, ...variants].map((form) => form.toLowerCase().replaceAll('-', ''))
    return (
      spellings.some((form) => form.startsWith(typed)) ||
      (typed.length >= shortestMeaning && (meaning.toLowerCase().includes(typed) || sample.headword.startsWith(typed))) ||
      translation.includes(typed) ||
      sample.senses.some((sense) => sense.meaning.includes(typed))
    )
  })
}

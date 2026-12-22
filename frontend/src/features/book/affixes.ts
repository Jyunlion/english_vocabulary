import type { ListedAffix } from './api'

const shortestMeaning = 3
const oftenForgottenTimes = 3

export type AffixFilter = 'all' | 'learned' | 'forgotten'

export function filterAffixes(affixes: ListedAffix[], filter: AffixFilter) {
  if (filter === 'learned') return affixes.filter(({ learned }) => learned)
  if (filter === 'forgotten') return affixes.filter(({ timesForgotten }) => timesForgotten >= oftenForgottenTimes).sort((a, b) => b.timesForgotten - a.timesForgotten)
  return affixes
}

export function byFirstLetter(affixes: ListedAffix[]) {
  const groups: { letter: string; affixes: ListedAffix[] }[] = []
  for (const affix of affixes) {
    const letter = affix.affix.charAt(0).toUpperCase()
    const last = groups.at(-1)
    if (last?.letter === letter) last.affixes.push(affix)
    else groups.push({ letter, affixes: [affix] })
  }
  return groups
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

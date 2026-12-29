import { baseForms } from './glosses'

const takesEs = /(?:[sxzo]|[cs]h)$/
const doublesLast = /[^aeiou][aeiou][^aeiouwxy]$/

export function formsOf(word: string) {
  const base = word.toLowerCase()
  const stems = [base, base.replace(/e$/, ''), ...(doublesLast.test(base) ? [base + base.at(-1)] : [])]
  const plural = takesEs.test(base) ? `${base}es` : `${base}s`
  const changed = [plural, ...stems.flatMap((stem) => [`${stem}ed`, `${stem}ing`]), base.replace(/y$/, 'ies'), base.replace(/y$/, 'ied')]
  return [...new Set([base, ...changed.filter((form) => baseForms(form).includes(base))])]
}

export function wholeWord(forms: string[]) {
  return new RegExp(`(?<![A-Za-z])(${forms.join('|')})(?![A-Za-z])`, 'gi')
}

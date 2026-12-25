import { useQuery } from '@tanstack/react-query'
import { api } from '@/lib/api'

export type Glosses = Record<string, string>

const minBaseLength = 3
const inflections: [ending: string, bases: string[]][] = [
  ['ies', ['y']],
  ['ied', ['y']],
  ['es', ['e', '']],
  ['s', ['']],
  ['ed', ['', 'e']],
  ['ing', ['', 'e']],
  ['ily', ['y']],
  ['ly', ['', 'le']],
  ['ier', ['y']],
  ['iest', ['y']],
  ['est', ['', 'e']],
  ['iness', ['y']],
  ['ness', ['']],
]
const lostFinalLetters = /[^aeiou][aeiou][^aeiouwxy]$/
const derivedForms: [ending: string, kind: string][] = [
  ['ly', '副詞'],
  ['ness', '名詞'],
]
const irregularNegatives: Record<string, string> = { wo: 'will', ca: 'can', sha: 'shall' }
const contractedEndings: Record<string, string[]> = { m: ['am'], re: ['are'], ve: ['have'], ll: ['will'], d: ['would', 'had'] }
const subjects = ['it', 'he', 'she', 'that', 'this', 'there', 'here', 'what', 'who', 'where', 'how']
export const noGlosses: Glosses = {}

export function useGlossList() {
  return useQuery({
    queryKey: ['glosses'],
    queryFn: async () => {
      const { glosses } = await api<{ glosses: Glosses }>('/glosses')
      return Object.keys(glosses).length > 0 ? glosses : noGlosses
    },
    staleTime: Infinity,
    gcTime: Infinity,
    networkMode: 'offlineFirst',
    retry: false,
  })
}

export function useGlosses() {
  return useGlossList().data ?? noGlosses
}

export async function forgetOldGlosses() {
  await fetch('/api/glosses', { cache: 'reload' }).catch(() => undefined)
}

export function meaningOf(glosses: Glosses, text: string) {
  const word = text.toLowerCase().replace('’', "'")
  const contraction = contractionOf(word)
  if (contraction) return contraction
  const base = word.replace(/'.*/, '')
  const form = explainedForm(glosses, base)
  if (form === undefined) return null
  const kind = form === base ? undefined : derivedForms.find(([ending]) => base.endsWith(ending))?.[1]
  return kind ? `${form} 的${kind}：${glosses[form]}` : glosses[form]
}

function explainedForm(glosses: Glosses, word: string) {
  return [word, ...baseForms(word)].find((candidate) => Object.hasOwn(glosses, candidate))
}

export function dictionaryForm(glosses: Glosses, text: string) {
  const word = text.toLowerCase().replace(/[’'].*/, '')
  return explainedForm(glosses, word) ?? word
}

function contractionOf(word: string) {
  const negated = /^(.+)n't$/.exec(word)?.[1]
  if (negated) return `${irregularNegatives[negated] ?? negated} not 的縮寫，表示「不、沒有」`
  const [, base, ending] = /^(.+)'(.+)$/.exec(word) ?? []
  if (word === "let's") return 'let us 的縮寫'
  const full = ending === 's' && subjects.includes(base) ? ['is', 'has'] : contractedEndings[ending]
  return full ? `${full.map((ended) => `${base === 'i' ? 'I' : base} ${ended}`).join(' 或 ')} 的縮寫` : null
}

export function baseForms(word: string) {
  return inflections.flatMap(([ending, bases]) => {
    const stem = word.slice(0, -ending.length)
    if (!word.endsWith(ending) || stem.length < minBaseLength) return []
    const undoubled = stem.at(-1) === stem.at(-2) && !bases.includes('y') ? [stem.slice(0, -1)] : []
    const likelyFirst = lostFinalLetters.test(stem) ? bases.toReversed() : bases
    return [...(ending === 'es' ? bases : likelyFirst).map((base) => stem + base), ...undoubled]
  })
}

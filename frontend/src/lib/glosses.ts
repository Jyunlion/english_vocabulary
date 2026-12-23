import { useQuery } from '@tanstack/react-query'
import { api } from '@/lib/api'

export type Glosses = Record<string, string>

const minBaseLength = 3
const inflections: [ending: string, bases: string[]][] = [
  ['ies', ['y']],
  ['ied', ['y']],
  ['es', ['', 'e']],
  ['s', ['']],
  ['ed', ['', 'e']],
  ['ing', ['', 'e']],
  ['ily', ['y']],
  ['ly', ['', 'le']],
]
const irregularNegatives: Record<string, string> = { wo: 'will', ca: 'can', sha: 'shall' }
const none: Glosses = {}

export function useGlosses() {
  const { data } = useQuery({
    queryKey: ['glosses'],
    queryFn: async () => (await api<{ glosses: Glosses }>('/glosses')).glosses,
    staleTime: Infinity,
    gcTime: Infinity,
    networkMode: 'offlineFirst',
    retry: false,
  })
  return data ?? none
}

export function meaningOf(glosses: Glosses, text: string) {
  const word = withoutContraction(text.toLowerCase())
  const form = [word, ...baseForms(word)].find((candidate) => Object.hasOwn(glosses, candidate))
  return form === undefined ? null : glosses[form]
}

function withoutContraction(word: string) {
  const [, negated] = /^(.+)n['’]t$/.exec(word) ?? []
  if (negated) return irregularNegatives[negated] ?? negated
  return word.replace(/['’].*/, '')
}

export function baseForms(word: string) {
  return inflections.flatMap(([ending, bases]) => {
    const stem = word.slice(0, -ending.length)
    if (!word.endsWith(ending) || stem.length < minBaseLength) return []
    const undoubled = stem.at(-1) === stem.at(-2) ? [stem.slice(0, -1)] : []
    return [...bases.map((base) => stem + base), ...undoubled]
  })
}

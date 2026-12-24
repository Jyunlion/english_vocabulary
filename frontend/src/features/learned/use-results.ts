import { useNames, type UseClue } from './missed-uses'

export type UseResults = Partial<Record<UseClue, boolean[]>>
export type UseStanding = { clue: UseClue; name: string; right: number; total: number }

export const useResultsKey = 'use-results'
const mostKept = 30
const enoughToTell = 10
const enoughToAdvise = 5

export const usePaths: Record<UseClue, string> = {
  'word-form': '/practice/word-forms',
  preposition: '/practice/patterns',
  collocation: '/practice/collocations',
  'near-synonym': '/practice/near-synonyms',
  'heard-sentence': '/practice/listening',
}

function stored(): UseResults {
  try {
    return JSON.parse(localStorage.getItem(useResultsKey) ?? '{}') as UseResults
  } catch {
    return {}
  }
}

export function replaceUseResults(results: UseResults) {
  try {
    localStorage.setItem(useResultsKey, JSON.stringify(results))
  } catch {
    return
  }
}

function store(clue: UseClue, results: boolean[]) {
  replaceUseResults({ ...stored(), [clue]: results.slice(-mostKept) })
}

export function countUseAnswer(clue: UseClue, isRight: boolean) {
  store(clue, [...(stored()[clue] ?? []), isRight])
}

export function uncountUseAnswer(clue: UseClue) {
  store(clue, (stored()[clue] ?? []).slice(0, -1))
}

export function weakestUse(): UseStanding | undefined {
  const standings = standingsByUse(enoughToAdvise)
  const [weakest] = standings
  return standings.length > 1 && weakest.right < weakest.total ? weakest : undefined
}

export function standingsByUse(fewest = enoughToTell): UseStanding[] {
  const results = stored()
  return (Object.keys(useNames) as UseClue[])
    .map((clue) => ({ clue, name: useNames[clue], right: (results[clue] ?? []).filter(Boolean).length, total: results[clue]?.length ?? 0 }))
    .filter(({ total }) => total >= fewest)
    .toSorted((a, b) => a.right / a.total - b.right / b.total)
}

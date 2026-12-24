import type { UseClue } from './missed-uses'

export type MeasuredClue = UseClue | 'heard-sentence'
type Results = Partial<Record<MeasuredClue, boolean[]>>
export type UseStanding = { clue: MeasuredClue; name: string; right: number; total: number }

const storageKey = 'use-results'
const mostKept = 30
const enoughToTell = 10
const names: Record<MeasuredClue, string> = { 'word-form': '選詞性', preposition: '選介系詞', 'near-synonym': '意思相近的', 'heard-sentence': '聽句子' }

function stored(): Results {
  try {
    return JSON.parse(localStorage.getItem(storageKey) ?? '{}') as Results
  } catch {
    return {}
  }
}

function store(clue: MeasuredClue, results: boolean[]) {
  try {
    localStorage.setItem(storageKey, JSON.stringify({ ...stored(), [clue]: results.slice(-mostKept) }))
  } catch {
    return
  }
}

export function countUseAnswer(clue: MeasuredClue, isRight: boolean) {
  store(clue, [...(stored()[clue] ?? []), isRight])
}

export function uncountUseAnswer(clue: MeasuredClue) {
  store(clue, (stored()[clue] ?? []).slice(0, -1))
}

export function standingsByUse(): UseStanding[] {
  const results = stored()
  return (Object.keys(names) as MeasuredClue[])
    .map((clue) => ({ clue, name: names[clue], right: (results[clue] ?? []).filter(Boolean).length, total: results[clue]?.length ?? 0 }))
    .filter(({ total }) => total >= enoughToTell)
    .toSorted((a, b) => a.right / a.total - b.right / b.total)
}

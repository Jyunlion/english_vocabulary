import { isUseClue, useNames, type UseClue } from './missed-uses'

type ReadingKind = 'reading-question' | 'heard-question' | 'passage-gap'
type ResultKind = UseClue | ReadingKind

export type UseResults = Partial<Record<ResultKind, boolean[]>>
type Score = { right: number; total: number }
type Standing<Kind> = Score & { clue: Kind; name: string; before?: Score }
export type UseStanding = Standing<UseClue>

export const useResultsKey = 'use-results'
const resultNames: Record<ResultKind, string> = { ...useNames, 'reading-question': '閱讀測驗', 'heard-question': '用聽的做閱讀測驗', 'passage-gap': '段落填空' }
const mostCompared = 30
const fewestBefore = 20
const mostKept = mostCompared * 2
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
  return allStandings(fewest).filter((standing): standing is UseStanding => isUseClue(standing.clue))
}

function scoreOf(answers: boolean[]): Score {
  return { right: answers.filter(Boolean).length, total: answers.length }
}

function percentOf({ right, total }: Score) {
  return `${Math.round((right / total) * 100)}%`
}

export function describeScore({ name, right, total, before }: Standing<ResultKind>) {
  return `${name}：${total >= mostCompared ? '最近 ' : ''}${total} 題對 ${right} 題${before ? `（${percentOf({ right, total })}），再前 ${before.total} 題是 ${percentOf(before)}` : ''}`
}

export function allStandings(fewest: number): Standing<ResultKind>[] {
  const results = stored()
  return (Object.keys(resultNames) as ResultKind[])
    .map((clue) => {
      const answers = results[clue] ?? []
      const before = scoreOf(answers.slice(0, -mostCompared))
      return { clue, name: resultNames[clue], ...scoreOf(answers.slice(-mostCompared)), ...(before.total >= fewestBefore && { before }) }
    })
    .filter(({ total }) => total >= fewest)
    .toSorted((a, b) => a.right / a.total - b.right / b.total)
}

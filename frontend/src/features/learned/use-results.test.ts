import { beforeEach, expect, test } from 'vitest'
import { allStandings, countUseAnswer, describeScore, replaceUseResults, standingsByUse, uncountUseAnswer, weakestUse } from './use-results'

beforeEach(() => localStorage.clear())

function answer(clue: Parameters<typeof countUseAnswer>[0], right: number, wrong: number) {
  for (let count = 0; count < wrong; count += 1) countUseAnswer(clue, false)
  for (let count = 0; count < right; count += 1) countUseAnswer(clue, true)
}

test('the kind answered worst comes first, and too few answers say nothing', () => {
  answer('preposition', 9, 1)
  answer('word-form', 4, 8)
  answer('near-synonym', 0, 9)
  expect(standingsByUse()).toEqual([
    { clue: 'word-form', name: '選詞性', right: 4, total: 12 },
    { clue: 'preposition', name: '選介系詞', right: 9, total: 10 },
  ])
})

test('reading exercises are listed with the others but never offered as word practice', () => {
  replaceUseResults({ 'passage-gap': [false, false, true], preposition: [true, true, false] })
  expect(allStandings(3)).toEqual([
    { clue: 'passage-gap', name: '段落填空', right: 1, total: 3 },
    { clue: 'preposition', name: '選介系詞', right: 2, total: 3 },
  ])
  expect(standingsByUse(3)).toMatchObject([{ clue: 'preposition' }])
})

test('only the latest answers count and an undone answer is taken back', () => {
  answer('preposition', 30, 5)
  const standings = standingsByUse()
  expect(standings).toMatchObject([{ right: 30, total: 30 }])
  countUseAnswer('preposition', false)
  expect(standingsByUse()).toMatchObject([{ right: 29, total: 30 }])
  uncountUseAnswer('preposition')
  expect(standingsByUse()).toEqual(standings)
})

test('the latest thirty are compared with those before once there are twenty of them', () => {
  answer('word-form', 24, 6)
  answer('word-form', 0, 19)
  expect(allStandings(3).map(describeScore)).toEqual(['選詞性：最近 30 題對 11 題'])
  localStorage.clear()
  answer('word-form', 10, 15)
  answer('word-form', 24, 6)
  expect(allStandings(3).map(describeScore)).toEqual(['選詞性：最近 30 題對 24 題（80%），再前 25 題是 40%'])
  answer('word-form', 60, 0)
  expect(allStandings(3).map(describeScore)).toEqual(['選詞性：最近 30 題對 30 題（100%），再前 30 題是 100%'])
})

test('the kind to work on is named once two kinds have a few answers and one has misses', () => {
  answer('preposition', 2, 3)
  expect(weakestUse()).toBeUndefined()
  answer('word-form', 4, 1)
  expect(weakestUse()).toMatchObject({ clue: 'preposition', right: 2, total: 5 })
  localStorage.clear()
  answer('preposition', 5, 0)
  answer('word-form', 5, 0)
  expect(weakestUse()).toBeUndefined()
})

import { afterEach, expect, test } from 'vitest'
import { problemReport, recordProblem, recordedProblems } from './problems'

afterEach(() => localStorage.clear())

test('the same problem in a row is counted once', () => {
  const failure = new Error('decode')
  recordProblem('發音播不出來', failure)
  recordProblem('發音播不出來', failure)
  recordProblem('程式錯誤', 'other')
  expect(recordedProblems().map(({ what, times }) => [what.split(' ')[0], times])).toEqual([
    ['發音播不出來：Error', 2],
    ['程式錯誤：other', 1],
  ])
})

test('only the latest problems are kept', () => {
  for (let index = 0; index < 40; index += 1) recordProblem('程式錯誤', `${index}`)
  expect(recordedProblems()).toHaveLength(30)
  expect(recordedProblems().at(-1)?.what).toBe('程式錯誤：39')
})

test('the report tells the device and what is still unsaved', () => {
  expect(problemReport(2)).toContain('還沒送出的紀錄 2 筆')
  expect(problemReport(2)).toContain('沒有記到問題。')
  recordProblem('PUT /words/7/card 回應 500', '伺服器沒有正常回應')
  expect(problemReport(0)).toContain('PUT /words/7/card 回應 500：伺服器沒有正常回應')
})

test('an unreadable record does not break the site', () => {
  localStorage.setItem('problems', '{"half')
  expect(recordedProblems()).toEqual([])
  recordProblem('程式錯誤', 'x')
  expect(recordedProblems()).toHaveLength(1)
})

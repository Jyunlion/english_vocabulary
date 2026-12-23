import { afterEach, expect, test } from 'vitest'
import { withWaitingChanges, type SavedWord } from './saved-words'

const kept = (term: string): SavedWord => ({ id: 1, term, meaning: '意思', sentence: '', focus: term, isWaiting: true })

function waitToSend(entries: { path: string; method: 'PUT' | 'DELETE'; body?: unknown }[]) {
  localStorage.setItem('unsaved-study', JSON.stringify(entries.map((entry, index) => ({ id: String(index), ...entry }))))
}

afterEach(() => localStorage.clear())

test('words kept, dropped or remembered offline stay that way before they are sent', () => {
  waitToSend([
    { path: '/saved-words/ad%20hoc', method: 'PUT', body: { meaning: '臨時的', sentence: 'An ad hoc plan.', focus: 'ad hoc' } },
    { path: '/saved-words/pen', method: 'DELETE' },
    { path: '/saved-words/tape/remembered', method: 'PUT' },
    { path: '/words/3/card', method: 'PUT' },
  ])
  const words = withWaitingChanges([kept('pen'), kept('tape'), kept('lamp')])
  expect(words.map(({ term, isWaiting }) => [term, isWaiting])).toEqual([
    ['ad hoc', true],
    ['tape', false],
    ['lamp', true],
  ])
})

test('an answer taken back offline asks the word again', () => {
  waitToSend([
    { path: '/saved-words/tape/remembered', method: 'PUT' },
    { path: '/saved-words/tape/remembered', method: 'DELETE' },
  ])
  expect(withWaitingChanges([kept('tape')])[0].isWaiting).toBe(true)
})

import { expect, test } from 'vitest'
import { formsOf, wholeWord } from './word-forms'

test.each([
  ['negotiate', ['negotiated', 'negotiates', 'negotiating']],
  ['plan', ['planned', 'planning', 'plans']],
  ['reply', ['replied', 'replies', 'replying']],
  ['fix', ['fixed', 'fixes', 'fixing']],
])('%s is also looked for in its other spellings', (word, others) => {
  expect(formsOf(word)).toEqual(expect.arrayContaining([word, ...others]))
})

test('no spelling is looked for that the word never has', () => {
  expect(formsOf('lamp')).toEqual(['lamp', 'lamps', 'lamped', 'lamping'])
})

test('a word inside a longer one does not count', () => {
  expect('The planet has a plan. Plans change.'.match(wholeWord(formsOf('plan')))).toEqual(['plan', 'Plans'])
})

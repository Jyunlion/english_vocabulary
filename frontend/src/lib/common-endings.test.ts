import { expect, test } from 'vitest'
import type { PartKind } from './book'
import { commonEndingOf } from './common-endings'

function endingOf(headword: string, form: string, meaning: string, kind: PartKind = 'suffix', translation?: string) {
  return commonEndingOf({ form, meaning, translation, kind }, headword)
}

test.each([
  ['naturalize', 'uralize', '動詞字尾', 'ize'],
  ['citizenship', 'izenship', '名詞字尾', 'ship'],
  ['nascent', 'scent', '形容詞字尾', 'ent'],
  ['accidental', 'ental', '形容詞字尾', 'al'],
  ['generalization', 'eralization', '名詞字尾', 'ization'],
  ['malicious', 'ic(i)ous', '形容詞字尾', 'ous'],
  ['tolerant of', 'erant', '形容詞字尾', 'ant'],
])('%s is recognised by its common ending', (headword, form, meaning, ending) => {
  expect(endingOf(headword, form, meaning)).toBe(ending)
})

test('an ending that stands for a person or an ability is found by its Chinese meaning', () => {
  expect(endingOf('spectator', 'ator', 'person', 'suffix', '人')).toBe('or')
  expect(endingOf('inalienable', 'enable', 'able', 'suffix', '能夠')).toBe('able')
})

test.each([
  ['the whole ending is already a common one', 'realize', 'ize', '動詞字尾'],
  ['only linking letters come before it', 'proficient', '(i)ent', '形容詞字尾'],
  ['another part of speech ends that way', 'stale', 'ental', '名詞字尾'],
  ['the letters only look like the ending', 'legislation', 'islation', '名詞字尾'],
  ['no common ending is inside', 'curriculum', 'riculum', '名詞字尾'],
  ['the ending has no known kind', 'extraterrestrial', 'estrial', '字尾'],
])('nothing is marked when %s', (_, headword, form, meaning) => {
  expect(endingOf(headword, form, meaning)).toBeNull()
})

test('only endings are marked', () => {
  expect(endingOf('mental', 'mental', '形容詞字尾', 'root')).toBeNull()
})

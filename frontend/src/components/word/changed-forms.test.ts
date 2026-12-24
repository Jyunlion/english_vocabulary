import { expect, test } from 'vitest'
import type { WordPart } from '@/lib/book'
import { changedForms } from './changed-forms'

const parts = (...forms: string[]) => forms.map((form) => ({ form, meaning: '', kind: 'root' }) as WordPart)

test('only parts spelled differently in the word are listed', () => {
  expect(changedForms(parts('un', 'help', 'ful'), 'Unhelpful')).toEqual([])
  expect(changedForms(parts('ad', 'gress', 'ive'), 'aggressive')).toEqual([{ form: 'ad', became: 'ag' }])
})

test('letters in brackets may be there or not', () => {
  expect(changedForms(parts('ped(i)', 'cure'), 'pedicure')).toEqual([])
  expect(changedForms(parts('norm(a)', 'al'), 'normal')).toEqual([])
})

test('the new spelling is told only when it is certain', () => {
  expect(changedForms(parts('ad', 'brev(i)', 'ate'), 'abbreviate')).toEqual([{ form: 'ad', became: 'ab' }])
  expect(changedForms(parts('re', 'pon', 'ent'), 'recent')).toEqual([{ form: 'pon', became: 'c' }])
  expect(changedForms(parts('ante', 'cess', 'tor'), 'ancestor')).toEqual([{ form: 'ante', became: null }, { form: 'cess', became: null }])
})

test('a prefix that blends into a root that also changed is told apart from it', () => {
  expect(changedForms(parts('ad', 'fact'), 'affair')).toEqual([{ form: 'ad', became: 'af' }, { form: 'fact', became: 'fair' }])
  expect(changedForms(parts('in', 'ple', 'y'), 'imply')).toEqual([{ form: 'in', became: 'im' }, { form: 'ple', became: 'pl' }])
})

test('only the word that holds the part is told in a phrase', () => {
  expect(changedForms(parts('ad', 'soci', 'ated'), 'be associated with')).toEqual([{ form: 'ad', became: 'as' }])
})

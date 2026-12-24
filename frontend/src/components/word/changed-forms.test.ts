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
  expect(changedForms(parts('in', 'ten', 'pos'), 'impost')).toEqual([{ form: 'in', became: null }, { form: 'ten', became: null }])
})

import { expect, test } from 'vitest'
import type { WordPart } from '@/lib/book'
import { changedForms } from './changed-forms'

const parts = (...forms: string[]) => forms.map((form) => ({ form, meaning: '', kind: 'root' }) as WordPart)

test('only parts spelled differently in the word are listed', () => {
  expect(changedForms(parts('un', 'help', 'ful'), 'Unhelpful')).toEqual([])
  expect(changedForms(parts('ad', 'gress', 'ive'), 'aggressive')).toEqual(['ad'])
})

test('letters in brackets may be there or not', () => {
  expect(changedForms(parts('ped(i)', 'cure'), 'pedicure')).toEqual([])
  expect(changedForms(parts('norm(a)', 'al'), 'normal')).toEqual([])
})

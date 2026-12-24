import type { WordPart } from '@/lib/book'

export type ChangedForm = { form: string; became: string | null }

function spellingsOf(form: string) {
  return [form.replace(/[()]/g, ''), form.replace(/\([^)]*\)/g, '')].map((spelling) => spelling.toLowerCase())
}

export function changedForms(parts: WordPart[], headword: string): ChangedForm[] {
  const word = headword.toLowerCase()
  const forms = parts.map(({ form }) => form)
  const isChanged = forms.map((form) => !spellingsOf(form).some((spelling) => word.includes(spelling)))
  return forms.flatMap((form, index) => (isChanged[index] ? [{ form, became: spellingBetween(word, forms, isChanged, index) }] : []))
}

function spellingBetween(word: string, forms: string[], isChanged: boolean[], index: number) {
  const start = startOfPart(word, forms, isChanged, index)
  const end = endOfPart(word, forms, isChanged, index, start ?? 0)
  if (start === null || end === null || start < 0 || end <= start) return null
  const spelling = word.slice(start, end).split(' ').at(-1)
  return spelling && spelling.length <= forms[index].length + 1 ? spelling : null
}

function startOfPart(word: string, forms: string[], isChanged: boolean[], index: number) {
  if (index === 0) return 0
  if (!isChanged[index - 1]) return endOf(word, forms[index - 1])
  return index === 1 ? endOfBlendedPrefix(word, forms[0]) : null
}

function endOfPart(word: string, forms: string[], isChanged: boolean[], index: number, start: number) {
  if (index === forms.length - 1) return word.length
  if (!isChanged[index + 1]) return startOf(word, forms[index + 1], start)
  return index === 0 ? endOfBlendedPrefix(word, forms[0]) : null
}

function endOfBlendedPrefix(word: string, prefix: string) {
  const blended = { ad: /^a([b-z])\1/, in: /^(im[bmp]|ill|irr)/ }[prefix]
  return blended?.test(word) ? 2 : null
}

function startOf(word: string, form: string, from: number) {
  return Math.max(...spellingsOf(form).map((spelling) => word.indexOf(spelling, from)))
}

function endOf(word: string, form: string) {
  return Math.max(...spellingsOf(form).filter((spelling) => word.includes(spelling)).map((spelling) => word.indexOf(spelling) + spelling.length))
}

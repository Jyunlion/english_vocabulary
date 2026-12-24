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
  if (isChanged[index - 1] || isChanged[index + 1]) return null
  const start = index === 0 ? 0 : endOf(word, forms[index - 1])
  const end = index === forms.length - 1 ? word.length : startOf(word, forms[index + 1], start)
  const spelling = word.slice(start, end)
  return start >= 0 && end > start && spelling.length <= forms[index].length + 1 ? spelling : null
}

function startOf(word: string, form: string, from: number) {
  return Math.max(...spellingsOf(form).map((spelling) => word.indexOf(spelling, from)))
}

function endOf(word: string, form: string) {
  return Math.max(...spellingsOf(form).filter((spelling) => word.includes(spelling)).map((spelling) => word.indexOf(spelling) + spelling.length))
}

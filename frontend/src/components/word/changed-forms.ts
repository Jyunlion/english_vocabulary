import type { WordPart } from '@/lib/book'

export function changedForms(parts: WordPart[], headword: string) {
  const word = headword.toLowerCase()
  return parts
    .map(({ form }) => form)
    .filter((form) => {
      const spellings = [form.replace(/\([^)]*\)/g, ''), form.replace(/[()]/g, '')]
      return !spellings.some((spelling) => word.includes(spelling.toLowerCase()))
    })
}

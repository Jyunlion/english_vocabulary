import { useQuery } from '@tanstack/react-query'
import type { WordPart } from './book'
import { withCopy } from './copies'
import { baseForms } from './glosses'

export type SplitWord = { headword: string; parts: WordPart[]; origin: string }

export function useSplitWord(text: string) {
  const { data } = useQuery({
    queryKey: ['split-words'],
    queryFn: () => withCopy<{ words: SplitWord[] }>('/split-words'),
    staleTime: Infinity,
    networkMode: 'always',
  })
  return data && splitWordOf(data.words, text)
}

export function splitWordOf(words: SplitWord[], text: string) {
  const typed = text.toLowerCase().replace(/[’'].*/, '')
  const forms = [typed, ...baseForms(typed)]
  return forms.map((form) => words.find(({ headword }) => headword === form)).find((word) => word !== undefined)
}

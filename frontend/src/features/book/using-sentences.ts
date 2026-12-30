import { useQuery } from '@tanstack/react-query'
import { useLocation } from 'react-router'
import { api } from '@/lib/api'
import { savedCopy, withFallback } from '@/lib/copies'
import { dictionaryForm, useGlosses } from '@/lib/glosses'
import { excerptWithTranslation } from '@/lib/matched-sentences'
import { sentences } from '@/lib/use-read-aloud'
import { formsOf, wholeWord } from '@/lib/word-forms'
import { paragraphsUsing, type OfflineCopy } from './offline-copy'

export type UsingParagraph = { readingId: number; title: string; text: string; translation: string }
export type UsingSentence = UsingParagraph & { focus: string[]; paragraph: string }

const mostShown = 3
const plainWord = /^[a-z]+$/

export function useSentencesUsing(text: string, seen = '') {
  const glosses = useGlosses()
  const { pathname } = useLocation()
  const typed = text.trim().toLowerCase()
  const forms = [...new Set([dictionaryForm(glosses, typed), typed].flatMap(formsOf))].filter((form) => plainWord.test(form))
  const { data = [] } = useQuery({
    queryKey: ['paragraphs', forms],
    queryFn: () => withFallback(fetchParagraphs(forms), () => savedParagraphs(forms)),
    enabled: plainWord.test(typed),
    networkMode: 'always',
    retry: false,
  })
  return data
    .filter(({ readingId }) => pathname !== `/readings/${readingId}`)
    .flatMap((paragraph) => sentenceIn(paragraph, forms) ?? [])
    .filter(({ text }) => !seen.includes(text))
    .slice(0, mostShown)
}

async function fetchParagraphs(forms: string[]) {
  const { paragraphs } = await api<{ paragraphs: UsingParagraph[] }>(`/paragraphs?${new URLSearchParams(forms.map((form) => ['form', form])).toString()}`)
  return paragraphs
}

async function savedParagraphs(forms: string[]) {
  const copy = await savedCopy<OfflineCopy>('/offline-copy')
  return copy && paragraphsUsing(copy.readings, forms)
}

export function sentenceIn(paragraph: UsingParagraph, forms: string[]): UsingSentence | null {
  const sentence = sentences(paragraph.text).find((candidate) => wholeWord(forms).test(candidate))
  if (!sentence) return null
  const { text, translation } = excerptWithTranslation(sentence, paragraph)
  return { ...paragraph, text, translation: paragraph.translation && translation, focus: [...new Set(text.match(wholeWord(forms)) ?? [])], paragraph: paragraph.text }
}

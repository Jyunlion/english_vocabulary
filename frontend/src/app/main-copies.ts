import { useEffect } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { affixesFirst, postponedFirst, readingsFirst, sectionsFirst } from '@/features/book/api'
import { keptSentencesFirst } from '@/features/book/kept-sentences'
import { savedWordsFirst } from '@/features/book/saved-words'
import { historyFirst, learnedFirst, relatedTermsFirst } from '@/features/learned/api'
import { beyondWordsFirst } from '@/features/learned/beyond-words'
import { examResultsFirst } from '@/features/learned/exam-api'
import { lastImportFirst } from '@/lib/content-revision'
import type { CopyFirst } from '@/lib/copy-first'

const todayCopies = [readingsFirst, lastImportFirst]
const otherCopies = [sectionsFirst, affixesFirst, postponedFirst, keptSentencesFirst, learnedFirst, historyFirst, savedWordsFirst, relatedTermsFirst, beyondWordsFirst, examResultsFirst]

export function useMainCopies() {
  const queryClient = useQueryClient()
  useEffect(() => {
    let isOpen = true
    const showAll = (copies: CopyFirst[]) => Promise.allSettled(copies.map((show) => show(queryClient, () => isOpen)))
    void showAll(todayCopies).then(() => showAll(otherCopies))
    return () => {
      isOpen = false
    }
  }, [queryClient])
}

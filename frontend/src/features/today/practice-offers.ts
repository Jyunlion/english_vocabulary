import { useAffixes } from '@/features/book/api'
import { useSavedWords, waitingWords } from '@/features/book/saved-words'
import { affixRound } from '@/features/learned/affix-practice'
import { useRelatedTerms } from '@/features/learned/api'
import { examSize, isExamDue, keptExam } from '@/features/learned/exam'
import { useExamResults } from '@/features/learned/exam-api'
import { practiceLeft, wasPractised } from '@/features/learned/kept-practice'
import { keep, kept } from '@/lib/kept-today'
import { useOutbox } from '@/lib/outbox'
import type { Summary } from '@/lib/summary'

export type Offer = { name: string; lead: string; action: string; to: string }

const storageKey = 'passed-offers'

export function usePracticeOffers({ forgottenCount, learnedCount, date }: Summary): Offer[] | null {
  const { waiting } = useOutbox()
  const canTakeExam = learnedCount >= examSize
  const saved = useSavedWords()
  const related = useRelatedTerms(waiting === 0)
  const affixes = useAffixes()
  const results = useExamResults(canTakeExam)
  if ([saved, related, affixes, results].some(({ isLoading }) => isLoading)) return null

  const savedCount = waitingWords(saved.data ?? []).length
  const affixCount = affixRound(affixes.data ?? []).length
  const terms = related.data ?? { related: [], waiting: 0 }
  const hasMoreTerms = terms.waiting > terms.related.length
  const hasStartedExam = keptExam()?.submitted === false
  const isExamOffered = hasStartedExam || (canTakeExam && results.data !== undefined && isExamDue(results.data, date))

  const offers = [
    hasStartedExam && { name: 'exam', lead: '小考還沒交卷。', action: '接著考', to: '/exam' },
    savedCount > 0 && { name: 'saved', lead: wasPractised('saved') ? '讀文章時收的單字，還沒記得的還有。' : '讀文章時收的單字還沒練。', action: `練這 ${savedCount} 個`, to: '/practice/saved' },
    forgottenCount > 0 && { name: 'forgotten', lead: '有些單字忘過兩次以上。', action: `練常忘的 ${forgottenCount} 個`, to: '/practice/forgotten' },
    isExamOffered && !hasStartedExam && { name: 'exam', lead: '想知道還記得多少？', action: `小考 ${examSize} 題`, to: '/exam' },
    terms.related.length > 0 && {
      name: 'related',
      lead: `${wasPractised('related') ? '還沒記得的衍生字和同義字還有' : '學過的單字還附了衍生字和同義字'}${hasMoreTerms ? `，有 ${terms.waiting} 個可以練` : ''}。`,
      action: `${hasMoreTerms ? '先練' : '練這'} ${terms.related.length} 個`,
      to: '/practice/related',
    },
    affixCount > 0 && { name: 'affixes', lead: wasPractised('affixes') ? '還沒記得的字首字根還有。' : '考考自己學過的字首字根。', action: `練 ${affixCount} 個`, to: '/practice/affixes' },
  ]
  return offers.filter((offer) => offer !== false).filter(({ name }) => practiceLeft(name) === 0 || name === 'exam')
}

export function firstNotPassed(offers: Offer[], passed: string[]) {
  return offers.find(({ name }) => !passed.includes(name)) ?? offers.at(0)
}

export function afterPassingOffer(offers: Offer[], passed: string[], name: string) {
  const later = [...passed, name]
  return offers.every((offer) => later.includes(offer.name)) ? [] : later
}

export function passedOffers() {
  return kept<string[]>(storageKey) ?? []
}

export function keepPassedOffers(names: string[]) {
  keep(storageKey, names)
}

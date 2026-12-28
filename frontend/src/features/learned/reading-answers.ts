import { saveLater } from '@/lib/outbox'

type ReadingAnswer = { readingId: number; kind: 'reading-question' | 'passage-gap'; place: number; isRight: boolean; isByEar?: boolean }

export function saveReadingAnswer(answerId: string, answer: ReadingAnswer, onSaved?: () => void) {
  saveLater(`/reading-answers/${answerId}`, 'PUT', answer, onSaved)
}

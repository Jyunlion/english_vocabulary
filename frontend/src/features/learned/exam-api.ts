import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { everyWord } from '@/features/book/offline-copy'
import { api } from '@/lib/api'
import { withCopy } from '@/lib/copies'
import { copyFirst } from '@/lib/copy-first'
import { studyDay } from '@/lib/kept-today'
import { saveLater, savedFirst, waitingUnder } from '@/lib/outbox'
import { examSize, learnedIn, learnedOnce, marked, type Exam, type ExamResult } from './exam'

const path = '/exam-results'

export function useExamWords(isWanted = true, fewest = 0) {
  const [day] = useState(() => studyDay())
  return useQuery({
    enabled: isWanted,
    queryKey: ['exam-words', day, fewest],
    queryFn: () => everyWord((words) => learnedOnce(words).length >= examSize && learnedIn(words) >= fewest),
    staleTime: Infinity,
    gcTime: 0,
    networkMode: 'always',
  })
}

const resultsIn = ({ results }: { results: ExamResult[] }) => withWaiting(results)

export const examResultsFirst = copyFirst(['exam-results'], path, resultsIn)

export function useExamResults(isWanted = true) {
  return useQuery({
    enabled: isWanted,
    queryKey: ['exam-results'],
    queryFn: async () => resultsIn(await withCopy<{ results: ExamResult[] }>(path, { load: () => savedFirst(() => api<{ results: ExamResult[] }>(path)) })),
    networkMode: 'always',
  })
}

function withWaiting(results: ExamResult[]) {
  const waiting = waitingUnder(path).map(({ path: waitingPath, body, day = studyDay() }) => ({
    ...(body as Pick<ExamResult, 'correct' | 'total'>),
    id: waitingPath.slice(path.length + 1),
    date: day,
  }))
  return [...waiting.toReversed().filter(({ id }) => results.every((result) => result.id !== id)), ...results]
}

export function useSubmitExam() {
  const queryClient = useQueryClient()
  return (exam: Exam) => {
    const correct = marked(exam).filter(({ isRight }) => isRight).length
    saveLater(`${path}/${exam.id}`, 'PUT', { correct, total: exam.questions.length })
    for (const key of ['exam-results', 'summary']) void queryClient.invalidateQueries({ queryKey: [key] })
  }
}

import { Link } from 'react-router'
import { fromToday } from '@/features/book/api'
import type { Summary } from '@/lib/summary'
import { examSize, isExamDue, keptExam } from './exam'
import { useExamResults } from './exam-api'

export function ExamLink({ summary: { learnedCount, date } }: { summary: Summary }) {
  const isPossible = learnedCount >= examSize
  const { data: results } = useExamResults(isPossible)
  const exam = keptExam()
  const isStarted = exam !== null && !exam.submitted
  if (!isStarted && (!isPossible || !results || !isExamDue(results, date))) return null
  return (
    <p className="mt-5">
      {isStarted ? '小考還沒交卷，' : '想知道還記得多少，'}
      <Link to="/exam" state={fromToday} className="inline-flex min-h-11 items-center font-bold underline underline-offset-4 outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">
        {isStarted ? '接著考' : `小考 ${examSize} 題`}
      </Link>
    </p>
  )
}

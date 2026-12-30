import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useParams } from 'react-router'
import { EmptyState } from '@/components/empty-state'
import { QueryState } from '@/components/query-state'
import { useMarkFinished, useReading, type Gap, type Reading } from '@/features/book/api'
import { sheetsOf } from '@/features/book/genre'
import { LeaveLink } from '@/features/study/leave-link'
import { saveLater } from '@/lib/outbox'
import { useStopwatch } from '@/lib/use-stopwatch'
import { BlankFilling, BlankResult, FillingRound } from './blank-filling'
import { fillGap, keepGaps, keptGaps, piecesOf, startGaps, type GapAttempt } from './gaps'
import { answerPath, readingPath } from './kept-practice'
import { saveReadingAnswer } from './reading-answers'
import { RedoNotice } from './redo-notice'
import { TimeSpent } from './time-spent'

export function GapsPage() {
  const { readingId = '' } = useParams()
  const reading = useReading(readingId)
  const leaveTo = readingPath(readingId)
  const { paragraphs, gaps = [] } = reading.data ?? {}
  if (reading.data && gaps.length > 0) return <Gaps key={JSON.stringify([paragraphs, gaps])} reading={reading.data} gaps={gaps} leaveTo={leaveTo} />
  return (
    <main className="mx-auto min-h-dvh max-w-2xl px-5 py-6">
      <LeaveLink to={leaveTo} />
      <div className="mt-6">
        <QueryState query={reading}>{() => <EmptyState to={leaveTo} action="回到短文">這篇沒有段落填空</EmptyState>}</QueryState>
      </div>
    </main>
  )
}

type GapsProps = { reading: Reading; gaps: Gap[]; leaveTo: string }

function Gaps({ reading, gaps, leaveTo }: GapsProps) {
  const { id: readingId, paragraphs, finished: isFinished } = reading
  const [attempt, setAttempt] = useState(() => keptGaps(readingId, gaps) ?? startGaps(gaps))
  const markFinished = useMarkFinished()
  const queryClient = useQueryClient()
  const takeSeconds = useStopwatch(!attempt.checked)
  const pieces = piecesOf(paragraphs, gaps)
  const sheets = sheetsOf(reading)

  function withTime(): GapAttempt {
    return { ...attempt, seconds: (attempt.seconds ?? 0) + takeSeconds() }
  }

  function update(next: GapAttempt) {
    setAttempt(next)
    keepGaps(readingId, next)
    return next.answers
  }

  function check() {
    gaps.forEach(({ answer }, index) => {
      const answerId = attempt.answerIds[index]
      const chosen = attempt.answers[index]
      if (chosen === null) saveLater(answerPath(answerId), 'PUT')
      else saveReadingAnswer(answerId, { readingId, kind: 'passage-gap', place: index + 1, isRight: chosen === answer }, () => queryClient.invalidateQueries({ queryKey: ['readings'], exact: true }))
    })
    update({ ...withTime(), checked: true })
    if (!isFinished) markFinished(readingId)
  }

  return (
    <FillingRound leaveTo={leaveTo} answers={attempt.answers} isChecked={attempt.checked}>
      {attempt.checked ? (
        <BlankResult
          timeSpent={<TimeSpent seconds={attempt.seconds} count={gaps.length} unit="格" />}
          whatNext={<RedoNotice />}
          sheets={sheets}
          paragraphs={pieces.map((part, index) => ({ pieces: part, translation: paragraphs[index].translation, notes: <Explanations gaps={gaps} paragraph={index + 1} /> }))}
          right={gaps.map(({ answer }) => answer)}
          chosen={attempt.answers}
          leaveTo={leaveTo}
          onRepeat={() => update({ ...startGaps(gaps), isAgain: true })}
        />
      ) : (
        <BlankFilling
          title="段落填空"
          sheets={sheets}
          paragraphs={pieces}
          answers={attempt.answers}
          optionsOf={(gap) => attempt.options[gap].map((form) => ({ value: form, form }))}
          onChanged={(gap, form) => update(fillGap(withTime(), gap, form))}
          onChecked={check}
        />
      )}
    </FillingRound>
  )
}

function Explanations({ gaps, paragraph }: { gaps: Gap[]; paragraph: number }) {
  const explained = gaps.flatMap((gap, index) => (gap.paragraph === paragraph ? [{ number: index + 1, text: gap.explanation }] : []))
  if (explained.length === 0) return null
  return (
    <ul className="mt-2 space-y-2 border-l-4 border-foreground/20 pl-3">
      {explained.map(({ number, text }) => (
        <li key={number} className="leading-relaxed">
          <span className="mr-2 text-muted-foreground tabular-nums">{number}</span>
          {text}
        </li>
      ))}
    </ul>
  )
}

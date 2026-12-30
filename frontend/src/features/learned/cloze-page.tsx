import { useRef, useState } from 'react'
import { useParams } from 'react-router'
import { QueryState } from '@/components/query-state'
import { lookupText, useMarkFinished, useReading, useReadingWords, type Paragraph, type StudiedWord } from '@/features/book/api'
import { EmptyToStory } from '@/features/book/empty-to-story'
import { sheetsOf, type Sheet } from '@/features/book/genre'
import { WordLookup } from '@/features/book/word-lookup'
import { LeaveLink } from '@/features/study/leave-link'
import { splitByFocus } from '@/lib/book'
import { saveLater } from '@/lib/outbox'
import { cn } from '@/lib/utils'
import { firstTomorrow } from './asked-tomorrow'
import { BlankFilling, BlankResult, FillingRound, type Piece } from './blank-filling'
import { clozeOf, drawCloze, fewestBlanksIn, fill, keepCloze, keptCloze, startAttempt, type Attempt, type Cloze } from './cloze'
import { useExamWords } from './exam-api'
import { answerPath, readingPath } from './kept-practice'
import { ReviewTomorrow } from './review-tomorrow'

const lookupButton = 'min-w-0 max-w-full cursor-pointer rounded-sm text-left whitespace-normal font-bold underline decoration-2 underline-offset-4 outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50'

type Material = { readingId: number; sheets: Sheet[]; isFinished: boolean; paragraphs: Paragraph[]; words: StudiedWord[]; others: StudiedWord[]; fewest: number }
type Round = { cloze: Cloze; attempt: Attempt }

export function ClozePage() {
  const { readingId = '' } = useParams()
  const reading = useReading(readingId)
  const words = useReadingWords(readingId)
  const others = useExamWords()
  const leaveTo = readingPath(readingId)
  const { id, own = false, finished = false, paragraphs = [] } = reading.data ?? {}
  const isReady = id !== undefined && words.data && !others.isPending
  const material = { readingId: id ?? 0, sheets: reading.data ? sheetsOf(reading.data) : [], isFinished: finished, paragraphs, words: words.data ?? [], others: others.data ?? [], fewest: fewestBlanksIn({ own }) }
  if (isReady) return <Rounds key={JSON.stringify(paragraphs)} material={material} leaveTo={leaveTo} />
  return (
    <main className="mx-auto min-h-dvh max-w-2xl px-5 py-6">
      <LeaveLink to={leaveTo} />
      <div className="mt-6">
        <QueryState query={reading}>{() => <QueryState query={words}>{() => <QueryState query={others}>{() => null}</QueryState>}</QueryState>}</QueryState>
      </div>
    </main>
  )
}

function resumed({ readingId, paragraphs, words, others }: Material): Round | null {
  const attempt = keptCloze(readingId)
  const cloze = attempt && clozeOf(attempt, paragraphs, words, others)
  return cloze && { cloze, attempt }
}

function started({ readingId, paragraphs, words, others, fewest }: Material, isAgain = false): Round | null {
  const cloze = drawCloze(paragraphs, words, others, fewest)
  if (!cloze) return null
  const attempt = { ...startAttempt(cloze), isAgain }
  keepCloze(readingId, attempt)
  return { cloze, attempt }
}

function Rounds({ material, leaveTo }: { material: Material; leaveTo: string }) {
  const markFinished = useMarkFinished()
  const [round, setRound] = useState(() => resumed(material) ?? started(material))
  const latest = useRef(round?.attempt)
  if (!round) {
    return (
      <main className="mx-auto min-h-dvh max-w-2xl px-5 py-6">
        <LeaveLink to={leaveTo} />
        <h1 className="mt-6 mb-5 text-3xl font-bold">文意選填</h1>
        <EmptyToStory except={material.readingId}>學過的單字還湊不出 {material.fewest} 格</EmptyToStory>
      </main>
    )
  }
  const { cloze, attempt } = round
  const { sheets, paragraphs, readingId, isFinished } = material

  function update(next: Attempt) {
    show({ cloze, attempt: next })
    keepCloze(readingId, next)
  }

  function show(next: typeof round) {
    latest.current = next?.attempt
    setRound(next)
  }

  function markScheduled() {
    if (latest.current === attempt) update({ ...attempt, isScheduled: true })
  }

  function check() {
    for (const answerId of attempt.answerIds) saveLater(answerPath(answerId), 'PUT')
    update({ ...attempt, checked: true })
    if (!isFinished) markFinished(readingId)
  }

  return (
    <FillingRound leaveTo={leaveTo} answers={attempt.answers} isChecked={attempt.checked}>
      {attempt.checked ? (
        <Result words={material.words} cloze={cloze} attempt={attempt} sheets={sheets} paragraphs={paragraphs} leaveTo={leaveTo} onRepeat={() => show(started(material, true))} onScheduled={markScheduled} />
      ) : (
        <Answering cloze={cloze} attempt={attempt} sheets={sheets} paragraphs={paragraphs} onChanged={update} onChecked={check} />
      )}
    </FillingRound>
  )
}

function piecesOf({ blanks }: Cloze, paragraphs: Paragraph[]): Piece[][] {
  return paragraphs.map((paragraph, index) =>
    splitByFocus(paragraph).map(({ text, isFocus }) => {
      const blank = isFocus ? blanks.findIndex(({ form, paragraph: place }) => place === index && form === text) : -1
      return { text, isMarked: isFocus, blank: blank >= 0 ? blank : undefined }
    }),
  )
}

type AnsweringProps = { cloze: Cloze; attempt: Attempt; sheets: Sheet[]; paragraphs: Paragraph[]; onChanged: (attempt: Attempt) => void; onChecked: () => void }

function Answering({ cloze, attempt, sheets, paragraphs, onChanged, onChecked }: AnsweringProps) {
  const unused = cloze.bank.length - cloze.blanks.length
  return (
    <BlankFilling
      title="文意選填"
      hint={unused > 0 ? `會剩下 ${unused} 個單字` : undefined}
      sheets={sheets}
      paragraphs={piecesOf(cloze, paragraphs)}
      answers={attempt.answers}
      optionsOf={() => cloze.bank.map(({ id, form }) => ({ value: id, form }))}
      isShared
      onChanged={(blank, wordId) => {
        const next = fill(attempt, blank, wordId)
        onChanged(next)
        return next.answers
      }}
      onChecked={onChecked}
    />
  )
}

type ResultProps = { words: StudiedWord[]; cloze: Cloze; attempt: Attempt; sheets: Sheet[]; paragraphs: Paragraph[]; leaveTo: string; onRepeat: () => void; onScheduled: () => void }

function Result({ words, cloze, attempt, sheets, paragraphs, leaveTo, onRepeat, onScheduled }: ResultProps) {
  const [lookup, setLookup] = useState<string | null>(null)
  const forms = new Map(cloze.bank.map(({ id, form }) => [id, form]))
  const missedIds = attempt.blanks.filter((id, blank) => attempt.answers[blank] !== id)
  return (
    <div className={cn('flex flex-1 flex-col', lookup && 'pb-[55dvh]')}>
      <BlankResult
        sheets={sheets}
      paragraphs={piecesOf(cloze, paragraphs).map((pieces, index) => ({ pieces, translation: paragraphs[index].translation }))}
        right={cloze.blanks.map(({ form }) => form)}
        chosen={attempt.answers.map((answer) => (answer === null ? null : (forms.get(answer) ?? null)))}
        leaveTo={leaveTo}
        onRepeat={onRepeat}
        renderMarked={(text) => (
          <button type="button" className={lookupButton} onClick={() => setLookup(lookupText(text))}>
            {text}
          </button>
        )}
        whatNext={<ReviewTomorrow which="填錯的" className="mt-3" wordIds={missedIds} firstTomorrow={firstTomorrow(words)} isScheduled={attempt.isScheduled === true} onScheduled={onScheduled} />}
      />
      {lookup && <WordLookup key={lookup} text={lookup} onClose={() => setLookup(null)} />}
    </div>
  )
}

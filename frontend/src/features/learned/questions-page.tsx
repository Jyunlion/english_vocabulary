import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Link, useLocation, useParams } from 'react-router'
import { QueryState } from '@/components/query-state'
import { KeyHint } from '@/components/key-hint'
import { Button } from '@/components/ui/button'
import { ReadAloudButton } from '@/components/word/read-aloud-button'
import { fromListening, fromQuestions, fromReading, useMarkFinished, useReading, type Paragraph, type Question } from '@/features/book/api'
import { isEasy, isEpisode } from '@/features/book/stories'
import { usePassageLookup } from '@/features/book/use-passage-lookup'
import { LeaveLink } from '@/features/study/leave-link'
import { RoundHeader } from '@/features/study/round-header'
import { saveLater } from '@/lib/outbox'
import { isProceedKey } from '@/lib/shortcuts'
import { useStopwatch } from '@/lib/use-stopwatch'
import { readingRate, readsSlowly, slowRate } from '@/lib/use-read-aloud'
import { useDoubleTapGuard } from '@/lib/use-double-tap'
import { useWayBack } from '@/lib/use-way-back'
import { cn } from '@/lib/utils'
import { createUUID } from '@/lib/uuid'
import { AnsweredOption } from './choice-card'
import { answerPath, readingPath } from './kept-practice'
import { isAnswerOption, keepAttempt, keptAttempt, missedQuestions, moveOn, optionsOf, pick, startAttempt, undoPick, type Attempt } from './kept-questions'
import { RedoNotice } from './redo-notice'
import { saveReadingAnswer } from './reading-answers'
import { TimeSpent } from './time-spent'
import { RightAnswer } from './right-answer'

export function QuestionsPage() {
  const { readingId = '' } = useParams()
  const reading = useReading(readingId)
  const leaveTo = readingPath(readingId)
  const { state } = useLocation() as { state: { from?: string } | null }
  const { id, paragraphs = [], questions = [], finished = false, translation = '' } = reading.data ?? {}
  const isListening = state?.from === fromListening.from || (state?.from !== fromReading.from && id !== undefined && keptAttempt(id, questions.length)?.isByEar === true)
  return (
    <main className={cn('mx-auto flex min-h-dvh max-w-2xl flex-col', !isListening && 'lg:max-w-6xl')}>
      {id && questions.length > 0 ? (
        <Quiz key={JSON.stringify(questions)} readingId={id} questions={questions} paragraphs={paragraphs} isFinished={finished} isListening={isListening} isForPleasure={isEasy({ translation }) || isEpisode({ translation })} leaveTo={leaveTo} />
      ) : (
        <div className="px-5 py-6">
          <LeaveLink to={leaveTo} />
          <div className="mt-6">
            <QueryState query={reading}>{() => <p className="text-lg">這篇沒有閱讀測驗。</p>}</QueryState>
          </div>
        </div>
      )}
    </main>
  )
}

type QuizProps = { readingId: number; questions: Question[]; paragraphs: Paragraph[]; isFinished: boolean; isListening: boolean; isForPleasure: boolean; leaveTo: string }

function Quiz({ readingId, questions, paragraphs, isFinished, isListening, isForPleasure, leaveTo }: QuizProps) {
  const [attempt, setAttempt] = useState(() => keptAttempt(readingId, questions.length) ?? startAttempt(questions))
  const [turn, setTurn] = useState(0)
  const [showsPassage, setShowsPassage] = useState(false)
  const queryClient = useQueryClient()
  const takeSeconds = useStopwatch(attempt.answers.length === attempt.current && attempt.current < questions.length)
  const refreshReadings = () => queryClient.invalidateQueries({ queryKey: ['readings'], exact: true })
  const [withLookup, lookupPanel, closeLookup] = usePassageLookup()
  const { orders, answers, current } = attempt
  const markFinished = useMarkFinished()
  const texts = paragraphs.map(({ text }) => text)
  const total = questions.length
  const left = total - answers.length
  const question = questions.at(current)

  function update(next: Attempt) {
    setAttempt(next)
    keepAttempt(readingId, next)
  }

  function show(next: Attempt) {
    update(next)
    setTurn((previous) => previous + 1)
    closeLookup()
  }

  function choose(option: number) {
    const answerId = createUUID()
    saveReadingAnswer(answerId, { readingId, kind: 'reading-question', place: current + 1, isRight: isAnswerOption(option), ...(isListening && { isByEar: true }) }, left === 1 ? refreshReadings : undefined)
    update({ ...pick(attempt, option, answerId), isByEar: isListening, seconds: (attempt.seconds ?? 0) + takeSeconds() })
    if (left === 1 && !isFinished) markFinished(readingId)
  }

  function undo() {
    const last = answers.at(-1)
    if (last) saveLater(answerPath(last.answerId), 'DELETE')
    show(undoPick(attempt))
  }

  return (
    <>
      <RoundHeader
        leaveTo={leaveTo}
        label="測驗進度"
        done={answers.length}
        total={total}
        remaining={left > 0 ? `還剩 ${left} 題` : null}
        onUndo={answers.length > 0 ? undo : null}
      />
      {question ? (
        <BesidePassage paragraphs={isListening ? null : paragraphs} isOpen={showsPassage} renderText={answers.length > current ? withLookup : ({ text }) => text}>
          {!isListening && (
            <Button variant="ghost" className="mr-1 mb-1 h-11 self-end text-base sm:mr-3 lg:hidden" aria-expanded={showsPassage} onClick={() => setShowsPassage(!showsPassage)}>
              {showsPassage ? '收起短文' : '看短文'}
            </Button>
          )}
          <Button asChild variant="ghost" className={cn('mr-1 mb-1 h-11 self-end text-base sm:mr-3', !isListening && 'hidden lg:inline-flex')}>
            <Link to={isListening ? `${leaveTo}/listening` : leaveTo} state={isListening ? null : fromQuestions}>{isListening ? '再聽一次' : '回去看短文'}</Link>
          </Button>
          <QuestionCard
            key={turn}
            question={question}
            order={orders[current]}
            evidence={paragraphs[question.paragraph - 1] && withLookup(paragraphs[question.paragraph - 1])}
            heard={isListening ? <HeardParagraph texts={texts} question={question} /> : null}
            isPassageBeside={!isListening}
            chosen={answers.at(current)?.option ?? null}
            isLast={current === total - 1}
            onChosen={choose}
            onNext={() => show(moveOn(attempt))}
          />
        </BesidePassage>
      ) : (
        <Result total={total} seconds={isListening ? undefined : attempt.seconds} isForPleasure={isForPleasure} missed={missedQuestions(attempt, questions)} texts={texts} isListening={isListening} leaveTo={leaveTo} onRepeat={() => show({ ...startAttempt(questions), isAgain: true, isByEar: isListening })} />
      )}
      {lookupPanel}
    </>
  )
}

function HeardParagraph({ texts, question }: { texts: string[]; question: Question }) {
  const text = texts.at(question.paragraph - 1)
  return text ? <ReadAloudButton text={text} within={texts} label="再聽這一段" rate={readsSlowly() ? slowRate : readingRate} /> : null
}

function BesidePassage({ paragraphs, isOpen, renderText, children }: { paragraphs: Paragraph[] | null; isOpen: boolean; renderText: (paragraph: Paragraph) => ReactNode; children: ReactNode }) {
  if (!paragraphs) return children
  return (
    <div className="flex flex-1 flex-col lg:grid lg:grid-cols-2 lg:items-start lg:gap-6">
      <section aria-label="短文" tabIndex={0} lang="en" className={cn('sticky top-0 z-10 max-h-[45dvh] space-y-5 overflow-y-auto overscroll-contain border-b-4 border-foreground bg-background px-5 pt-3 pb-5 text-lg leading-relaxed outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 sm:px-8 lg:block lg:max-h-dvh lg:border-b-0 lg:px-8 lg:pt-0 lg:pb-10', !isOpen && 'hidden')}>
        {paragraphs.map((paragraph, index) => (
          <p key={index}>{renderText(paragraph)}</p>
        ))}
      </section>
      <div className="flex flex-1 flex-col">{children}</div>
    </div>
  )
}

type QuestionCardProps = {
  question: Question
  order: number[]
  evidence?: ReactNode
  heard: ReactNode
  isPassageBeside: boolean
  chosen: number | null
  isLast: boolean
  onChosen: (option: number) => void
  onNext: () => void
}

function QuestionCard({ question, order, evidence, heard, isPassageBeside, chosen, isLast, onChosen, onNext }: QuestionCardProps) {
  const options = optionsOf(question, order)
  const isAnswered = chosen !== null
  const isRight = options.some(({ option, isAnswer }) => isAnswer && option === chosen)
  const heading = useRef<HTMLHeadingElement>(null)
  const status = useRef<HTMLParagraphElement>(null)
  const evidenceText = useRef<HTMLParagraphElement>(null)
  const [showsEvidence, setShowsEvidence] = useState(false)
  const unlessDoubleTap = useDoubleTapGuard(isAnswered)

  useEffect(() => {
    heading.current?.focus({ preventScroll: true })
    window.scrollTo(0, 0)
  }, [])

  useEffect(() => {
    if (!isAnswered) return
    status.current?.focus({ preventScroll: true })
    window.scrollTo(0, document.documentElement.scrollHeight)
    status.current?.scrollIntoView({ block: 'nearest' })
  }, [isAnswered])

  useEffect(() => {
    evidenceText.current?.scrollIntoView({ block: 'nearest' })
  }, [showsEvidence])

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.repeat || event.ctrlKey || event.metaKey || event.altKey) return
      const picked = order[Number(event.key) - 1]
      if (!isAnswered && picked !== undefined) onChosen(picked)
      if (isAnswered && isProceedKey(event)) {
        event.preventDefault()
        onNext()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  })

  return (
    <>
      <div className="flex-1">
        <section className="bg-field px-5 py-8 sm:px-8">
          <h1 ref={heading} tabIndex={-1} lang="en" className="text-xl leading-snug font-bold break-words outline-none">
            {question.question}
          </h1>
        </section>
        <ul className="grid grid-cols-[minmax(0,1fr)] gap-3 px-5 py-6 sm:px-8">
          {options.map(({ option, text, isAnswer }, index) => (
            <li key={option}>
              {isAnswered ? (
                <AnsweredOption term={text} meaning="" isAnswer={isAnswer} isChosen={option === chosen} />
              ) : (
                <Button
                  variant="outline"
                  className="h-auto min-h-14 w-full justify-start px-5 py-3 text-left text-lg whitespace-normal"
                  lang="en"
                  onClick={unlessDoubleTap(() => onChosen(option))}
                >
                  <KeyHint>{index + 1}</KeyHint>
                  <span className="min-w-0 break-words">{text}</span>
                </Button>
              )}
            </li>
          ))}
        </ul>
        {isAnswered && (
          <div className="px-5 pb-7 sm:px-8">
            <p ref={status} role="status" tabIndex={-1} className="scroll-mt-4 text-xl font-bold outline-none">
              {isRight ? '答對了' : '答錯了'}
            </p>
            {!isRight && (
              <div className="mt-3">
                <RightAnswer term={question.answer} />
              </div>
            )}
            <p className="mt-3 text-lg leading-relaxed">{question.explanation}</p>
            {heard}
            {evidence && (
              <Button
                variant="ghost"
                className={cn('mt-2 -ml-4 h-11 text-base text-muted-foreground', isPassageBeside && 'lg:hidden')}
                aria-expanded={showsEvidence}
                onClick={() => setShowsEvidence(!showsEvidence)}
              >
                {showsEvidence ? '收起原文' : '看原文這一段'}
              </Button>
            )}
            {showsEvidence && evidence && (
              <p ref={evidenceText} lang="en" className="mt-2 scroll-mt-4 scroll-mb-28 text-lg leading-relaxed break-words">
                {evidence}
              </p>
            )}
          </div>
        )}
      </div>
      {isAnswered && (
        <footer className="sticky bottom-0 bg-background px-5 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))] sm:px-8">
          <Button className="h-14 w-full text-lg" onClick={unlessDoubleTap(onNext)}>
            {isLast ? '看結果' : '下一題'}
          </Button>
        </footer>
      )}
    </>
  )
}

function Evidence({ text }: { text?: string }) {
  if (!text) return null
  return (
    <details>
      <summary className="flex min-h-11 w-fit cursor-pointer list-none items-center underline underline-offset-4 outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">看原文這一段</summary>
      <p lang="en" className="pb-2 text-lg leading-relaxed break-words">
        {text}
      </p>
    </details>
  )
}

type ResultProps = { total: number; isForPleasure: boolean; seconds?: number; missed: Question[]; texts: string[]; isListening: boolean; leaveTo: string; onRepeat: () => void }

function Result({ total, isForPleasure, seconds, missed, texts, isListening, leaveTo, onRepeat }: ResultProps) {
  const goBack = useWayBack(leaveTo)
  const heading = useRef<HTMLHeadingElement>(null)
  const unlessDoubleTap = useDoubleTapGuard(total)

  useEffect(() => {
    heading.current?.focus({ preventScroll: true })
    window.scrollTo(0, 0)
  }, [])

  return (
    <section className="mx-5 mt-6 mb-10 bg-field px-5 py-10 sm:mx-8 sm:px-8">
      <h1 ref={heading} tabIndex={-1} className="text-3xl font-bold outline-none">
        {missed.length === 0 ? `${total} 題都答對了` : `${total} 題答對 ${total - missed.length} 題`}
      </h1>
      <TimeSpent seconds={seconds} count={total} unit="題" isForPleasure={isForPleasure} />
      {missed.length > 0 && (
        <>
          <p className="mt-3 text-lg">答錯的是：</p>
          <ul className="mt-3 divide-y border-y border-foreground/20">
            {missed.map((missedQuestion) => (
              <li key={missedQuestion.question} className="py-3">
                <p lang="en" className="text-lg break-words">
                  {missedQuestion.question}
                </p>
                <p className="mt-1">
                  正確答案：
                  <span lang="en" className="text-lg font-bold break-words">
                    {missedQuestion.answer}
                  </span>
                </p>
                {isListening && <HeardParagraph texts={texts} question={missedQuestion} />}
                <Evidence text={texts.at(missedQuestion.paragraph - 1)} />
              </li>
            ))}
          </ul>
          <RedoNotice />
        </>
      )}
      <div className="mt-7 flex flex-wrap gap-3">
        <Button asChild className="h-auto min-h-14 max-w-full px-8 py-3 text-lg whitespace-normal">
          <Link to={leaveTo} onClick={goBack}>回到短文</Link>
        </Button>
        <Button variant="outline" className="h-auto min-h-14 max-w-full px-8 py-3 text-lg whitespace-normal" onClick={unlessDoubleTap(onRepeat)}>
          再做一次
        </Button>
      </div>
    </section>
  )
}

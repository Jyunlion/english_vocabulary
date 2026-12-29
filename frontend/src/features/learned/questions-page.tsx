import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { BookOpen, Headphones } from 'lucide-react'
import { Link, useLocation, useParams } from 'react-router'
import { FoldSummary } from '@/components/fold-summary'
import { EmptyState } from '@/components/empty-state'
import { QueryState } from '@/components/query-state'
import { ScoreTitle } from '@/components/score-title'
import { RevealButton } from '@/components/reveal-button'
import { Button } from '@/components/ui/button'
import { ReadAloudButton } from '@/components/word/read-aloud-button'
import { fromListening, fromReading, useMarkFinished, useReading, type Paragraph, type Question } from '@/features/book/api'
import { isEasy, isEpisode } from '@/features/book/stories'
import { usePassageLookup } from '@/features/book/use-passage-lookup'
import { LeaveLink } from '@/features/study/leave-link'
import { RoundHeader } from '@/features/study/round-header'
import { saveLater } from '@/lib/outbox'
import { useStopwatch } from '@/lib/use-stopwatch'
import { readingRate, readsSlowly, slowRate } from '@/lib/use-read-aloud'
import { useDoubleTapGuard } from '@/lib/use-double-tap'
import { useTopOfScreen } from '@/lib/use-top-of-screen'
import { useWayBack } from '@/lib/use-way-back'
import { cn } from '@/lib/utils'
import { createUUID } from '@/lib/uuid'
import { AnsweredOption } from './choice-card'
import { FilledField } from './filled-field'
import { answerPath, readingPath } from './kept-practice'
import { isAnswerOption, keepAttempt, keptAttempt, missedQuestions, moveOn, optionsOf, pick, startAttempt, undoPick, type Attempt } from './kept-questions'
import { FinishedLink, footerButton, NextFooter, OptionButton, OptionList, QuestionStage, roundFooter } from './question-stage'
import { RedoNotice } from './redo-notice'
import { saveReadingAnswer } from './reading-answers'
import { TimeSpent } from './time-spent'
import { RightAnswer, SpokenRightAnswer, WrongAnswer } from './right-answer'
import { useChoiceCard } from './use-choice-card'
import { Verdict } from './verdict'

const spaceAboveEvidence = 16

export function QuestionsPage() {
  const { readingId = '' } = useParams()
  const reading = useReading(readingId)
  const leaveTo = readingPath(readingId)
  const { state } = useLocation() as { state: { from?: string } | null }
  const { id, paragraphs = [], questions = [], finished = false, translation = '' } = reading.data ?? {}
  const isListening = state?.from === fromListening.from || (state?.from !== fromReading.from && id !== undefined && keptAttempt(id, questions.length)?.isByEar === true)
  if (id && questions.length > 0) {
    return <Quiz key={JSON.stringify(questions)} readingId={id} questions={questions} paragraphs={paragraphs} isFinished={finished} isListening={isListening} isForPleasure={isEasy({ translation }) || isEpisode({ translation })} leaveTo={leaveTo} />
  }
  return (
    <main className="mx-auto min-h-dvh max-w-2xl px-5 py-6">
      <LeaveLink to={leaveTo} />
      <div className="mt-6">
        <QueryState query={reading}>{() => <EmptyState to={leaveTo} action="回到短文">這篇沒有閱讀測驗</EmptyState>}</QueryState>
      </div>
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
  const isAnswered = answers.length > current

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
    <main className={cn('mx-auto flex min-h-dvh max-w-2xl flex-col', question && 'sideways:max-w-4xl', question && !isListening && 'lg:max-w-6xl')}>
      <RoundHeader
        leaveTo={leaveTo}
        label="測驗進度"
        done={answers.length}
        total={total}
        remaining={left > 0 ? `還剩 ${left} 題` : null}
        onUndo={answers.length > 0 ? undo : null}
      >
        {question && !isListening && (
          <Button variant="ghost" className="h-11 text-base lg:hidden" aria-expanded={showsPassage} onClick={() => setShowsPassage(!showsPassage)}>
            <BookOpen aria-hidden className="size-5" />
            {showsPassage ? '收起短文' : '看短文'}
          </Button>
        )}
        {question && isListening && (
          <Button asChild variant="ghost" className="h-11 text-base">
            <Link to={`${leaveTo}/listening`}>
              <Headphones aria-hidden className="size-5" />
              再聽一次
            </Link>
          </Button>
        )}
      </RoundHeader>
      {question ? (
        <BesidePassage paragraphs={isListening ? null : paragraphs} isOpen={showsPassage} evidence={isAnswered ? question.paragraph - 1 : null} renderText={isAnswered ? withLookup : ({ text }) => text}>
          <QuestionCard
            key={turn}
            question={question}
            order={orders[current]}
            evidence={!showsPassage && paragraphs[question.paragraph - 1] && withLookup(paragraphs[question.paragraph - 1])}
            heard={isListening ? <HeardParagraph texts={texts} question={question} /> : null}
            isPassageBeside={!isListening}
            isPassageOpen={!isListening && showsPassage}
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
    </main>
  )
}

function HeardParagraph({ texts, question }: { texts: string[]; question: Question }) {
  const text = texts.at(question.paragraph - 1)
  return text ? <ReadAloudButton text={text} within={texts} label="再聽這一段" rate={readsSlowly() ? slowRate : readingRate} /> : null
}

type BesidePassageProps = { paragraphs: Paragraph[] | null; isOpen: boolean; evidence: number | null; renderText: (paragraph: Paragraph) => ReactNode; children: ReactNode }

function BesidePassage({ paragraphs, isOpen, evidence, renderText, children }: BesidePassageProps) {
  const passage = useRef<HTMLElement>(null)

  useLayoutEffect(() => {
    const [panel, answering] = [passage.current, passage.current?.querySelector('[aria-current]')]
    if (!panel || !answering) return
    const [shown, wanted] = [panel.getBoundingClientRect(), answering.getBoundingClientRect()]
    if (wanted.top < shown.top || wanted.bottom > Math.min(shown.bottom, window.innerHeight)) panel.scrollTop += wanted.top - shown.top - spaceAboveEvidence
  }, [evidence, isOpen])

  if (!paragraphs) return children
  return (
    <div className={cn('flex flex-1 flex-col lg:grid lg:grid-cols-2', isOpen && 'sideways:grid sideways:grid-cols-2')}>
      <section
        ref={passage}
        aria-label="短文"
        tabIndex={0}
        lang="en"
        className={cn(
          'sticky top-0 z-10 max-h-[45dvh] space-y-5 self-stretch overflow-y-auto overscroll-contain border-b-4 border-foreground bg-background px-5 pt-3 pb-5 text-lg leading-relaxed outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:ring-inset sm:px-8 sideways:max-h-dvh sideways:self-start sideways:border-b-0 lg:block lg:max-h-[calc(100dvh-4.25rem)] lg:self-start lg:border-b-0 lg:pb-10',
          !isOpen && 'hidden',
        )}
      >
        {paragraphs.map((paragraph, index) => (
          <p key={index} aria-current={index === evidence || undefined} className="rounded-xs aria-[current]:bg-field aria-[current]:shadow-[0_0_0_0.5rem_var(--field)]">
            {renderText(paragraph)}
          </p>
        ))}
      </section>
      <div className="flex min-w-0 flex-1 flex-col">{children}</div>
    </div>
  )
}

type QuestionCardProps = {
  question: Question
  order: number[]
  evidence?: ReactNode
  heard: ReactNode
  isPassageBeside: boolean
  isPassageOpen: boolean
  chosen: number | null
  isLast: boolean
  onChosen: (option: number) => void
  onNext: () => void
}

function QuestionCard({ question, order, evidence, heard, isPassageBeside, isPassageOpen, chosen, isLast, onChosen, onNext }: QuestionCardProps) {
  const options = optionsOf(question, order)
  const terms = options.map(({ text }) => text)
  const picked = options.find(({ option }) => option === chosen)
  const isAnswered = picked !== undefined
  const status = useRef<HTMLParagraphElement>(null)
  const evidenceText = useRef<HTMLParagraphElement>(null)
  const [showsEvidence, setShowsEvidence] = useState(false)
  const { heading, stage, choose } = useChoiceCard({ terms, chosen: picked?.text ?? null, onChosen: (term) => onChosen(options[terms.indexOf(term)].option), onNext })

  useEffect(() => {
    if (isAnswered) status.current?.focus({ preventScroll: true })
  }, [isAnswered])

  useEffect(() => {
    evidenceText.current?.scrollIntoView({ block: 'nearest' })
  }, [showsEvidence])

  return (
    <>
      <QuestionStage
        ref={stage}
        isStacked={isPassageOpen}
        question={
          <h1 ref={heading} tabIndex={-1} lang="en" data-opens="question" className={cn('min-w-0 leading-snug font-bold wrap-break-word outline-none', isAnswered ? 'text-xl' : 'text-2xl sm:text-3xl sideways:text-2xl')}>
            {question.question}
          </h1>
        }
        answers={
          <OptionList terms={terms}>
            {(term, index) =>
              isAnswered ? (
                <AnsweredOption term={term} meaning="" isAnswer={options[index].isAnswer} isChosen={term === picked.text} />
              ) : (
                <OptionButton index={index} lang="en" onChosen={() => choose(term)}>
                  {term}
                </OptionButton>
              )
            }
          </OptionList>
        }
        explanation={
          isAnswered ? (
            <>
              <Verdict ref={status} isRight={picked.isAnswer} className={isPassageOpen ? 'scroll-mt-[calc(45dvh+1rem)] sideways:scroll-mt-4 lg:scroll-mt-4' : undefined}>
                {picked.isAnswer ? '答對了' : '答錯了'}
              </Verdict>
              {!picked.isAnswer && <SpokenRightAnswer term={question.answer} />}
              <p className="mt-3 text-lg leading-relaxed">{question.explanation}</p>
              {heard}
              {evidence && (
                <RevealButton isOpen={showsEvidence} className={cn('mt-2', isPassageBeside && 'lg:hidden')} onClick={() => setShowsEvidence(!showsEvidence)}>
                  {showsEvidence ? '收起原文' : '看原文這一段'}
                </RevealButton>
              )}
              {showsEvidence && evidence && (
                <p ref={evidenceText} lang="en" className={cn('mt-2 scroll-mt-4 scroll-mb-28 text-lg leading-relaxed break-words', isPassageBeside && 'lg:hidden')}>
                  {evidence}
                </p>
              )}
            </>
          ) : undefined
        }
      />
      {isAnswered && <NextFooter onNext={onNext}>{isLast ? '看結果' : '下一題'}</NextFooter>}
    </>
  )
}

function Evidence({ text }: { text?: string }) {
  if (!text) return null
  return (
    <details>
      <FoldSummary>看原文這一段</FoldSummary>
      <p lang="en" className="pb-2 text-lg leading-relaxed break-words">
        {text}
      </p>
    </details>
  )
}

type ResultProps = { total: number; isForPleasure: boolean; seconds?: number; missed: ReturnType<typeof missedQuestions>; texts: string[]; isListening: boolean; leaveTo: string; onRepeat: () => void }

function Result({ total, isForPleasure, seconds, missed, texts, isListening, leaveTo, onRepeat }: ResultProps) {
  const goBack = useWayBack(leaveTo)
  const heading = useTopOfScreen()
  const unlessDoubleTap = useDoubleTapGuard(total)

  return (
    <>
      <FilledField>
        <ScoreTitle ref={heading} right={total - missed.length} total={total} unit="題" isLarge />
        <TimeSpent seconds={seconds} count={total} unit="題" isForPleasure={isForPleasure} />
      </FilledField>
      {missed.length > 0 && (
        <section className="px-5 py-6 sm:px-8">
          <h2 className="mb-2 font-bold">答錯的 {missed.length} 題</h2>
          <ul className="divide-y border-y">
            {missed.map(({ question: missedQuestion, chosen }) => (
              <li key={missedQuestion.question} className="py-3">
                <p lang="en" className="text-lg break-words">
                  {missedQuestion.question}
                </p>
                <div className="mt-1">
                  {chosen && <WrongAnswer term={chosen} />}
                  <RightAnswer term={missedQuestion.answer} />
                </div>
                {isListening && <HeardParagraph texts={texts} question={missedQuestion} />}
                <Evidence text={texts.at(missedQuestion.paragraph - 1)} />
              </li>
            ))}
          </ul>
          <RedoNotice />
        </section>
      )}
      <footer className={cn(roundFooter, 'flex flex-wrap gap-3')}>
        <Button variant="outline" className={footerButton} onClick={unlessDoubleTap(onRepeat)}>
          再做一次
        </Button>
        <FinishedLink to={leaveTo} variant="default" onClick={goBack}>
          回到短文
        </FinishedLink>
      </footer>
    </>
  )
}

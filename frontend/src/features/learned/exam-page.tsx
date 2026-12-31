import { useEffect, useState, type ReactNode } from 'react'
import { ChevronDown, ClipboardList, TrendingUp, X } from 'lucide-react'
import { useLocation, useNavigate } from 'react-router'
import { BarRow } from '@/components/bar-row'
import { IconLine } from '@/components/icon-line'
import { QueryState } from '@/components/query-state'
import { KeyHint } from '@/components/key-hint'
import { ScoreTitle } from '@/components/score-title'
import { Button } from '@/components/ui/button'
import { fittingHeadword } from '@/components/word/headword-size'
import { Highlighted } from '@/components/word/highlighted'
import { BlankedSentence } from '@/components/word/sentence-prompt'
import { fromToday, type StudiedWord } from '@/features/book/api'
import { RoundHeader } from '@/features/study/round-header'
import { studyDay } from '@/lib/kept-today'
import { keptSummary, useSummary } from '@/lib/summary'
import { isProceedKey, useProceedKey } from '@/lib/shortcuts'
import { useDoubleTap, useDoubleTapGuard } from '@/lib/use-double-tap'
import { useSettled } from '@/lib/use-settled'
import { useTopOfScreen } from '@/lib/use-top-of-screen'
import { cn } from '@/lib/utils'
import { TranslationOnDemand } from '@/components/word/translation-on-demand'
import { dayOfMoment, momentLabel } from './day-label'
import { choose, drawQuestions, examSize, gainOverLast, goTo, keepExam, keptExam, learnedIn, learnedOnce, marked, momentOf, nextPosition, rememberedBetween, startExam, unansweredIn, type Exam, type ExamResult, type Question } from './exam'
import { useExamResults, useExamWords, useSubmitExam } from './exam-api'
import { FilledField } from './filled-field'
import { forgetPractice } from './kept-practice'
import { KeptTranslation } from './kept-translation'
import { FinishedLink, footerButton, QuestionLine, QuestionStage, roundFooter } from './question-stage'
import { ReviewTomorrow } from './review-tomorrow'


export function ExamPage() {
  const state = useLocation().state as { from?: string; startsAnew?: boolean } | null
  const navigate = useNavigate()
  const leaveTo = state?.from === fromToday.from ? '/' : '/learned'
  const [exam, setExam] = useState(() => (state?.startsAnew && keptExam()?.submitted ? null : keptExam()))
  const submit = useSubmitExam()

  function update(next: Exam) {
    setExam(next)
    keepExam(next)
  }

  function start(...drawn: Drawn) {
    forgetPractice('exam')
    update(startExam(...drawn))
    if (state?.startsAnew) void navigate('.', { replace: true, state: { from: state.from } })
  }

  function handIn(finished: Exam) {
    update({ ...finished, submitted: true })
    submit(finished)
  }

  return (
    <main className="mx-auto flex min-h-dvh max-w-2xl flex-col">
      {!exam ? (
        <StartScreen leaveTo={leaveTo} onStart={start} onReopened={() => setExam(keptExam())} />
      ) : exam.submitted ? (
        <ResultScreen exam={exam} leaveTo={leaveTo} onScheduled={() => update({ ...exam, scheduled: true })} onLeft={() => setExam(null)} />
      ) : (
        <>
          <RoundHeader
            leaveTo={leaveTo}
            label="小考進度"
            done={exam.questions.length - unansweredIn(exam).length}
            total={exam.questions.length}
            remaining={progressText(exam)}
            onUndo={null}
          />
          {exam.position < exam.questions.length ? (
            <QuestionScreen key={exam.position} exam={exam} question={exam.questions[exam.position]} onChanged={update} />
          ) : (
            <HandInScreen exam={exam} onChanged={update} onHandedIn={() => handIn(exam)} />
          )}
        </>
      )}
    </main>
  )
}

function progressText(exam: Exam) {
  if (exam.position >= exam.questions.length) return null
  return exam.hasSeenAll ? `第 ${exam.position + 1} 題` : `還剩 ${unansweredIn(exam).length} 題`
}

type Drawn = [questions: Question[], learnedCount: number, firmCount: number]
type StartScreenProps = { leaveTo: string; onStart: (...drawn: Drawn) => void; onReopened: () => void }

function StartScreen({ leaveTo, onStart, onReopened }: StartScreenProps) {
  const { data: summary = keptSummary(), isLoading, failureCount } = useSummary()
  const isCountKnown = Boolean(summary) || !isLoading || failureCount > 0
  const words = useExamWords(isCountKnown, summary?.learnedCount)
  const areResultsSettled = useSettled([useExamResults()])
  const isLoadingOffer = words.isPending ? words.failureCount === 0 : !areResultsSettled
  return (
    <>
      <RoundHeader leaveTo={leaveTo} label="小考進度" done={0} total={0} remaining={null} onUndo={null} />
      {words.data && areResultsSettled ? (
        <Offer words={words.data} onStart={onStart} onReopened={onReopened} />
      ) : (
        <FilledField>
          <ExamTitle className={isLoadingOffer ? 'opacity-0' : undefined} />
          <QueryState query={words}>{() => null}</QueryState>
        </FilledField>
      )}
    </>
  )
}

function ExamTitle({ className }: { className?: string }) {
  return <h1 className={cn('text-3xl font-bold', className)}>小考</h1>
}

function Offer({ words, onStart, onReopened }: Omit<StartScreenProps, 'leaveTo'> & { words: StudiedWord[] }) {
  const [questions] = useState(() => drawQuestions(words, keptExam()?.questions.map(({ wordId }) => wordId)))
  const learned = learnedOnce(words)
  const learnedCount = learned.length
  const firmCount = learned.filter(({ status }) => status === 'firm').length
  const { data: summary } = useSummary()
  const hasLearnedEnough = learnedCount >= examSize
  const isReady = hasLearnedEnough && questions.length >= examSize
  useProceedKey(() => isReady && onStart(questions, learnedCount, firmCount), { takesSpace: false })
  const hasJustLearned = summary !== undefined && summary.learnedCount > learnedIn(words)
  return (
    <>
      <FilledField>
        <ExamTitle />
        {isReady ? (
          <>
            <p className="sr-only">{`從學過的 ${learnedCount} 個不同的單字裡隨機出 ${examSize} 題`}</p>
            <p aria-hidden className="mt-2 text-2xl">
              <span className="mr-2 text-[clamp(3.75rem,14dvh,7rem)] leading-none font-bold tabular-nums">{examSize}</span>題
            </p>
            <p aria-hidden className="mt-3 text-lg text-muted-foreground">
              從 <span className="font-bold text-foreground tabular-nums">{learnedCount.toLocaleString('en-US')}</span> 個不同的單字裡隨機抽
            </p>
            {hasJustLearned && <p className="mt-2 text-muted-foreground">今天剛學的先不考</p>}
          </>
        ) : (
          <p className="mt-3 text-lg">{hasLearnedEnough ? `學過的單字意思太接近，還湊不出 ${examSize} 題。再多學幾個就可以考。` : `學過 ${examSize} 個單字後就可以考，現在學過 ${learnedCount} 個。`}</p>
        )}
      </FilledField>
      {keptExam()?.submitted && (
        <Button variant="outline" className="mx-5 mt-5 h-12 self-start px-5 text-lg sm:mx-8" onClick={onReopened}>
          <ClipboardList aria-hidden className="size-5" />
          看今天考的成績
        </Button>
      )}
      <PastResults />
      {isReady && (
        <footer className={roundFooter}>
          <Button className="h-16 w-full text-lg sideways:h-12" onClick={() => onStart(questions, learnedCount, firmCount)}>
            開始
          </Button>
        </footer>
      )}
    </>
  )
}

function PastResults() {
  const { data: results = [], isError } = useExamResults()
  if (isError) return <p className="px-5 py-6 sm:px-8">之前的成績現在讀不到，連上後再打開就看得到。</p>
  if (results.length === 0) return null
  return (
    <section className="px-5 py-6 sm:px-8">
      <h2 className="text-lg font-bold">之前的成績</h2>
      <ul className="mt-3 space-y-2">
        {results.map((result) => {
          const { id, correct, total } = result
          const taken = takenAt(result, results)
          return (
            <li key={id}>
              <span className="sr-only">{`${taken}，${total} 題答對 ${correct} 題`}</span>
              <span aria-hidden>
                <BarRow name={taken} value={correct} max={total} figure={`${correct} / ${total}`} />
              </span>
            </li>
          )
        })}
      </ul>
    </section>
  )
}

function takenAt(result: ExamResult, results: ExamResult[]) {
  const today = studyDay()
  const day = dayOfMoment(momentOf(result), today)
  const isOnlyThatDay = !results.some((other) => other.id !== result.id && dayOfMoment(momentOf(other), today) === day)
  return isOnlyThatDay ? day : momentLabel(momentOf(result), today)
}

type QuestionScreenProps = { exam: Exam; question: Question; onChanged: (exam: Exam) => void }

function QuestionScreen({ exam, question: { headword, sentence, options }, onChanged }: QuestionScreenProps) {
  const heading = useTopOfScreen()
  const isDoubleTap = useDoubleTap(exam.position)
  const unlessDoubleTap = useDoubleTapGuard(exam.position)
  const chosen = exam.answers[exam.position]
  const { position, questions, hasSeenAll } = exam
  const next = nextPosition(exam)
  const isReturning = hasSeenAll && next === questions.length
  const isSkipping = !chosen && !isReturning
  const spelling = fittingHeadword(headword, 'front')

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.repeat || event.ctrlKey || event.metaKey || event.altKey) return
      const option = options[Number(event.key) - 1]
      if (option) onChanged(choose(exam, option.term))
      if (chosen && isProceedKey(event)) {
        event.preventDefault()
        onChanged(goTo(exam, next))
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  })

  return (
    <>
      <QuestionStage
        question={
          <>
            {sentence && <BlankedSentence example={sentence} />}
            <h1 id="question" ref={heading} tabIndex={-1} className="outline-none">
              {!sentence && (
                <span lang="en" style={spelling.style} className={cn('block', spelling.className)}>
                  {headword}
                </span>
              )}
              <QuestionLine>{sentence ? '空格裡是哪一個單字？' : '是什麼意思？'}</QuestionLine>
            </h1>
            {sentence && <TranslationOnDemand>{sentence.translation}</TranslationOnDemand>}
          </>
        }
        answers={
          <div role="radiogroup" aria-labelledby="question" className="grid grid-cols-[minmax(0,1fr)] gap-[clamp(0.375rem,1.2dvh,0.75rem)]">
            {options.map(({ term, meaning }, index) => (
              <label
                key={term}
                className="flex min-h-[clamp(2.75rem,6.7dvh,3.5rem)] cursor-pointer items-center gap-4 rounded-md border px-5 py-1.5 text-lg hover:bg-muted has-checked:border-foreground has-checked:bg-muted has-checked:font-bold has-focus-visible:ring-[3px] has-focus-visible:ring-ring/50"
                onClick={(event) => {
                  if (isDoubleTap(event)) event.preventDefault()
                }}
              >
                <input type="radio" name="answer" checked={chosen === term} onChange={() => onChanged(choose(exam, term))} className="size-5 shrink-0 accent-foreground outline-none" />
                <KeyHint>{index + 1}</KeyHint>
                <span lang={sentence ? 'en' : undefined} className="min-w-0 break-words">
                  {sentence ? term : meaning}
                </span>
              </label>
            ))}
          </div>
        }
      />
      <Footer>
        {position > 0 && (
          <Button variant="outline" className={footerButton} onClick={unlessDoubleTap(() => onChanged(goTo(exam, position - 1)))}>
            上一題
          </Button>
        )}
        <Button variant={isSkipping ? 'outline' : 'default'} className={footerButton} onClick={unlessDoubleTap(() => onChanged(goTo(exam, next)))}>
          {isReturning ? '回去交卷' : isSkipping ? '先跳過' : next === questions.length ? <CheckBeforeHandIn /> : '下一題'}
        </Button>
      </Footer>
    </>
  )
}

function CheckBeforeHandIn() {
  return (
    <span className="break-keep">
      交卷前
      <wbr />
      檢查
    </span>
  )
}

function Footer({ children }: { children: ReactNode }) {
  return <footer className={cn(roundFooter, 'flex flex-wrap gap-3')}>{children}</footer>
}

const settledMs = 800

function HandInScreen({ exam, onChanged, onHandedIn }: { exam: Exam; onChanged: (exam: Exam) => void; onHandedIn: () => void }) {
  const heading = useTopOfScreen()
  const unlessDoubleTap = useDoubleTapGuard(exam.id)
  const unanswered = unansweredIn(exam)
  const [shownAt] = useState(() => performance.now())
  useProceedKey(() => unanswered.length === 0 && performance.now() - shownAt > settledMs && onHandedIn(), { takesSpace: false })
  return (
    <>
      <FilledField>
          <h1 ref={heading} tabIndex={-1} className="text-3xl font-bold outline-none">
            {unanswered.length > 0 ? `還有 ${unanswered.length} 題沒答` : `${exam.questions.length} 題都答了`}
          </h1>
          <ol className="mt-8 grid grid-cols-5 gap-2 short:mt-3 sideways:grid-cols-10">
            {exam.questions.map((_, position) => {
              const isEmpty = unanswered.includes(position)
              return (
                <li key={position}>
                  <Button
                    variant="outline"
                    className={cn('h-12 w-full text-base tabular-nums', isEmpty ? 'border-2 border-dashed border-foreground' : 'border-transparent bg-foreground/15 shadow-none')}
                    aria-label={`${position + 1}，${isEmpty ? '還沒答' : '答了，可以改'}`}
                    onClick={unlessDoubleTap(() => onChanged(goTo(exam, position)))}
                  >
                    {position + 1}
                  </Button>
                </li>
              )
            })}
          </ol>
      </FilledField>
      <Footer>
        {unanswered.length > 0 ? (
          <Button className={footerButton} onClick={unlessDoubleTap(() => onChanged(goTo(exam, unanswered[0])))}>
            答第 {unanswered[0] + 1} 題
          </Button>
        ) : (
          <Button variant="outline" className={footerButton} onClick={unlessDoubleTap(() => onChanged(goTo(exam, exam.questions.length - 1)))}>
            上一題
          </Button>
        )}
        <Button variant={unanswered.length > 0 ? 'outline' : 'default'} className={footerButton} onClick={unlessDoubleTap(() => onHandedIn())}>
          交卷
        </Button>
      </Footer>
    </>
  )
}

type ResultScreenProps = { exam: Exam; leaveTo: string; onScheduled: () => void; onLeft: () => void }

function ResultScreen({ exam, leaveTo, onScheduled, onLeft }: ResultScreenProps) {
  const heading = useTopOfScreen()
  const { data: results = [] } = useExamResults()
  const answers = marked(exam)
  const right = answers.filter(({ isRight }) => isRight)
  const wrong = answers.filter(({ isRight }) => !isRight)
  const hasWrong = wrong.length > 0
  const unlessDoubleTap = useDoubleTapGuard(null)
  const remembered = rememberedBetween(right.length, exam)
  const position = results.findIndex(({ id }) => id === exam.id)
  const gain = position < 0 ? null : gainOverLast(results.slice(position))
  return (
    <>
      <RoundHeader leaveTo={leaveTo} label="小考進度" done={1} total={1} remaining={null} onUndo={null} />
      <FilledField>
        <ScoreTitle ref={heading} right={right.length} total={answers.length} unit="題" />
        {gain !== null && gain > 0 && (
          <IconLine Icon={TrendingUp} className="mt-4 text-lg">
            比上次多 {gain} 題
          </IconLine>
        )}
        {remembered && exam.learnedCount && <RememberedRange {...remembered} learnedCount={exam.learnedCount} firmCount={exam.firmCount ?? 0} />}
      </FilledField>
      <div className="px-5 py-6 sm:px-8">
        {hasWrong && (
          <>
            <h2 className="mb-2 font-bold">答錯的 {wrong.length} 個</h2>
            <ul className="divide-y border-y">
              {wrong.map(({ wordId, headword, meaning, sentence, chosen }) => (
                <li key={wordId} className="py-3">
                  <WordMeaning headword={headword} meaning={meaning} />
                  <p className="mt-1 flex items-start gap-2 text-muted-foreground">
                    <X aria-label="你選的" className="mt-0.5 size-5 shrink-0 text-destructive" />
                    <span className="min-w-0">
                      {chosen ? (
                        <>
                          <span lang="en">{chosen.term}</span> {chosen.meaning}
                        </>
                      ) : (
                        '沒有作答'
                      )}
                    </span>
                  </p>
                  {sentence && (
                    <>
                      <p lang="en" className="mt-2 leading-relaxed">
                        <Highlighted example={sentence} />
                      </p>
                      <KeptTranslation sentence={{ text: sentence.text, translation: sentence.translation, source: headword }} className="mt-1" />
                    </>
                  )}
                </li>
              ))}
            </ul>
            <ReviewTomorrow wordIds={wrong.map(({ wordId }) => wordId)} firstTomorrow={wrong.flatMap(({ wordId, isFirstTomorrow }) => (isFirstTomorrow ? [wordId] : []))} isScheduled={exam.scheduled === true} onScheduled={onScheduled} />
          </>
        )}
        {right.length > 0 && (
          <details className="group/fold mt-3 first:mt-0">
            <summary className="flex min-h-14 cursor-pointer list-none items-center gap-3 outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">
              <h2 className="flex-1 text-lg group-open/fold:font-bold">答對的 {right.length} 個</h2>
              <ChevronDown aria-hidden className="size-5 shrink-0 group-open/fold:rotate-180" />
            </summary>
            <ul className="divide-y border-y">
              {right.map(({ wordId, headword, meaning }) => (
                <li key={wordId} className="py-2">
                  <WordMeaning headword={headword} meaning={meaning} />
                </li>
              ))}
            </ul>
          </details>
        )}
        {hasWrong && (
          <Button variant="outline" className="mt-5 h-12 px-5 text-lg" onClick={unlessDoubleTap(onLeft)}>
            再考一次
          </Button>
        )}
      </div>
      <Footer>
        {!hasWrong && (
          <Button variant="outline" className={footerButton} onClick={unlessDoubleTap(onLeft)}>
            再考一次
          </Button>
        )}
        <FinishedLink to="/" variant={hasWrong ? 'outline' : 'default'}>
          回到今天
        </FinishedLink>
        {hasWrong && (
          <FinishedLink to="/practice/exam" variant="default">
            練這 {wrong.length} 個
          </FinishedLink>
        )}
      </Footer>
    </>
  )
}

type RememberedRangeProps = { fewest: number; most: number; learnedCount: number; firmCount: number }

function RememberedRange({ fewest, most, learnedCount, firmCount }: RememberedRangeProps) {
  const [from, to, firm] = [fewest, most, firmCount].map((count) => (count / learnedCount) * 100)
  return (
    <div className="mt-6">
      <LabelAt from={from} to={to} className="font-bold">
        大約記得 {fewest.toLocaleString('en-US')} 到 {most.toLocaleString('en-US')} 個
      </LabelAt>
      <div className="relative mt-1.5">
        <div aria-hidden className="relative h-4 bg-(--track)">
          <span className="absolute inset-y-0 bg-foreground" style={{ left: `${from}%`, width: `${to - from}%` }} />
          {firmCount > 0 && <span className="absolute top-0 -bottom-2.5 w-1 -translate-x-1/2 bg-foreground ring-2 ring-field" style={{ left: `${firm}%` }} />}
        </div>
        {firmCount > 0 && (
          <LabelAt from={firm} to={firm} className="pt-3">
            記牢了 {firmCount.toLocaleString('en-US')} 個
          </LabelAt>
        )}
        <span aria-hidden className="absolute top-0 right-0 -bottom-2 w-0.5 bg-foreground" />
      </div>
      <p className="mt-2.5 text-right">學過 {learnedCount.toLocaleString('en-US')} 個不同的單字</p>
    </div>
  )
}

function LabelAt({ from, to, className, children }: { from: number; to: number; className?: string; children: ReactNode }) {
  const isLate = from + to > 100
  return (
    <p className={cn('flex', isLate && 'flex-row-reverse', className)}>
      <span aria-hidden className={cn(isLate && 'min-w-3')} style={{ flexBasis: `${isLate ? 100 - to : from}%` }} />
      <span className={cn('max-w-[calc(100%-0.75rem)] shrink-0', !isLate && 'mr-3')}>{children}</span>
    </p>
  )
}

function WordMeaning({ headword, meaning }: Pick<Question, 'headword' | 'meaning'>) {
  return (
    <p>
      <span lang="en" className="mr-3 text-lg font-bold break-words">
        {headword}
      </span>
      {meaning}
    </p>
  )
}

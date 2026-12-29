import { useEffect, useRef, useState, type ReactNode } from 'react'
import { CalendarCheck, ChevronDown, TrendingUp, X } from 'lucide-react'
import { Link, useLocation } from 'react-router'
import { BarRow } from '@/components/bar-row'
import { Figures } from '@/components/figures'
import { IconLine } from '@/components/icon-line'
import { QueryState } from '@/components/query-state'
import { KeyHint } from '@/components/key-hint'
import { ScoreTitle } from '@/components/score-title'
import { Button } from '@/components/ui/button'
import { Highlighted } from '@/components/word/highlighted'
import { BlankedSentence } from '@/components/word/sentence-prompt'
import { fromToday, type StudiedWord } from '@/features/book/api'
import { LeaveLink } from '@/features/study/leave-link'
import { RoundHeader } from '@/features/study/round-header'
import { studyDay } from '@/lib/kept-today'
import { keptSummary, useSummary } from '@/lib/summary'
import { isProceedKey } from '@/lib/shortcuts'
import { useDoubleTap, useDoubleTapGuard } from '@/lib/use-double-tap'
import { cn } from '@/lib/utils'
import { useReviewTomorrow } from './api'
import { TranslationOnDemand } from '@/components/word/translation-on-demand'
import { dayLabel } from './day-label'
import { choose, drawQuestions, examSize, gainOverLast, goTo, isFarBelow, keepExam, keptExam, learnedIn, learnedOnce, marked, nextPosition, rememberedBetween, startExam, unansweredIn, type Exam, type Question } from './exam'
import { useExamResults, useExamWords, useSubmitExam } from './exam-api'
import { forgetPractice } from './kept-practice'

const wideButton = 'h-auto min-h-14 max-w-full px-8 py-3 text-lg whitespace-normal'
const footerButton = 'h-auto min-h-14 flex-1 basis-20 px-2 py-2 text-lg whitespace-normal'

export function ExamPage() {
  const state = useLocation().state as { from?: string } | null
  const leaveTo = state?.from === fromToday.from ? '/' : '/learned'
  const [exam, setExam] = useState(keptExam)
  const submit = useSubmitExam()

  function update(next: Exam) {
    setExam(next)
    keepExam(next)
  }

  function start(questions: Question[], learnedCount: number) {
    forgetPractice('exam')
    update(startExam(questions, learnedCount))
  }

  function handIn(finished: Exam) {
    update({ ...finished, submitted: true })
    submit(finished)
  }

  return (
    <main className="mx-auto flex min-h-dvh max-w-2xl flex-col">
      {!exam ? (
        <StartScreen leaveTo={leaveTo} onStart={start} />
      ) : exam.submitted ? (
        <ResultScreen exam={exam} leaveTo={leaveTo} onScheduled={() => update({ ...exam, scheduled: true })} onLeft={() => setExam(null)} />
      ) : (
        <>
          <RoundHeader
            leaveTo={leaveTo}
            label="小考進度"
            done={exam.questions.length - unansweredIn(exam).length}
            total={exam.questions.length}
            remaining={exam.position < exam.questions.length ? `第 ${exam.position + 1} 題，共 ${exam.questions.length} 題` : null}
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

function useTopOfScreen() {
  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    heading.current?.focus({ preventScroll: true })
    window.scrollTo(0, 0)
  }, [])
  return heading
}

function StartScreen({ leaveTo, onStart }: { leaveTo: string; onStart: (questions: Question[], learnedCount: number) => void }) {
  const { data: summary = keptSummary(), isLoading, failureCount } = useSummary()
  const isCountKnown = Boolean(summary) || !isLoading || failureCount > 0
  const words = useExamWords(isCountKnown, summary?.learnedCount)
  return (
    <div className="px-5 py-6">
      <LeaveLink to={leaveTo} />
      <section className="mt-6 bg-field px-5 py-8 sm:px-8">
        <h1 className="text-3xl font-bold">小考</h1>
        <QueryState query={words}>{(data) => <Offer words={data} onStart={onStart} />}</QueryState>
      </section>
      <PastResults />
    </div>
  )
}

function Offer({ words, onStart }: { words: StudiedWord[]; onStart: (questions: Question[], learnedCount: number) => void }) {
  const [questions] = useState(() => drawQuestions(words, keptExam()?.questions.map(({ wordId }) => wordId)))
  const learnedCount = learnedOnce(words).length
  const { data: summary } = useSummary()
  const hasJustLearned = summary !== undefined && summary.learnedCount > learnedIn(words)
  if (learnedCount < examSize) return <p className="mt-3 text-lg">學過 {examSize} 個單字後就可以考，現在學過 {learnedCount} 個。</p>
  if (questions.length < examSize) return <p className="mt-3 text-lg">學過的單字意思太接近，還湊不出 {examSize} 題。再多學幾個就可以考。</p>
  return (
    <>
      <div className="mt-5">
        <Figures spoken={`從學過的 ${learnedCount} 個單字裡隨機出 ${examSize} 題`} figures={[{ count: examSize, name: '題' }, { count: learnedCount, name: '個單字裡隨機抽' }]} />
      </div>
      {hasJustLearned && <p className="mt-4 text-muted-foreground">今天剛學的先不考</p>}
      <Button className="mt-7 h-14 w-full text-lg sm:w-56" onClick={() => onStart(questions, learnedCount)}>
        開始
      </Button>
    </>
  )
}

function PastResults() {
  const { data: results = [], isError } = useExamResults()
  if (isError) return <p className="mt-8">之前的成績現在讀不到，連上後再打開就看得到。</p>
  if (results.length === 0) return null
  return (
    <section className="mt-10">
      <h2 className="text-xl font-bold">之前的成績</h2>
      <ul className="mt-3 space-y-2">
        {results.map(({ id, date, correct, total }) => (
          <li key={id}>
            <span className="sr-only">{`${dayLabel(date, studyDay())}，${total} 題答對 ${correct} 題`}</span>
            <span aria-hidden>
              <BarRow name={dayLabel(date, studyDay())} value={correct} max={total} figure={`${correct} / ${total}`} />
            </span>
          </li>
        ))}
      </ul>
    </section>
  )
}

type QuestionScreenProps = { exam: Exam; question: Question; onChanged: (exam: Exam) => void }

function QuestionScreen({ exam, question: { headword, sentence, options }, onChanged }: QuestionScreenProps) {
  const heading = useTopOfScreen()
  const isDoubleTap = useDoubleTap(exam.position)
  const unlessDoubleTap = useDoubleTapGuard(exam.position)
  const chosen = exam.answers[exam.position]
  const { position, questions, hasSeenAll } = exam
  const next = nextPosition(exam)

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
      <div className="flex-1 sideways:grid sideways:grid-cols-2 sideways:content-start">
        <section className="min-w-0 bg-field px-5 py-5 sideways:py-4 sm:px-8">
          {sentence && (
            <div className="mb-2">
              <BlankedSentence example={sentence} />
              <TranslationOnDemand>{sentence.translation}</TranslationOnDemand>
            </div>
          )}
          <h1 id="question" ref={heading} tabIndex={-1} className="text-xl leading-snug font-bold outline-none">
            {sentence ? (
              '空格裡是哪一個單字？'
            ) : (
              <>
                <span lang="en" className="block text-4xl break-words">
                  {headword}
                </span>
                <span className="mt-3 block">是什麼意思？</span>
              </>
            )}
          </h1>
        </section>
        <div role="radiogroup" aria-labelledby="question" className="grid grid-cols-[minmax(0,1fr)] content-start gap-2 px-5 py-4 sideways:py-3 sm:px-8">
          {options.map(({ term, meaning }, index) => (
            <label
              key={term}
              className="flex cursor-pointer items-center gap-4 rounded-md border px-5 min-h-12 py-2 text-lg hover:bg-muted has-checked:border-foreground has-checked:bg-muted has-checked:font-bold has-focus-visible:ring-[3px] has-focus-visible:ring-ring/50"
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
      </div>
      <Footer>
        {position > 0 && (
          <Button variant="outline" className={footerButton} onClick={unlessDoubleTap(() => onChanged(goTo(exam, position - 1)))}>
            上一題
          </Button>
        )}
        <Button className={footerButton} onClick={unlessDoubleTap(() => onChanged(goTo(exam, next)))}>
          {hasSeenAll && next === questions.length ? '回去交卷' : '下一題'}
        </Button>
      </Footer>
    </>
  )
}

function Footer({ children }: { children: ReactNode }) {
  return <footer className="sticky bottom-0 flex flex-wrap gap-3 border-t bg-background px-5 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))] sm:px-8">{children}</footer>
}

function HandInScreen({ exam, onChanged, onHandedIn }: { exam: Exam; onChanged: (exam: Exam) => void; onHandedIn: () => void }) {
  const heading = useTopOfScreen()
  const unlessDoubleTap = useDoubleTapGuard(exam.id)
  const unanswered = unansweredIn(exam)
  const isFull = unanswered.length === 0

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (!isFull || event.repeat || event.ctrlKey || event.metaKey || event.altKey || !isProceedKey(event)) return
      event.preventDefault()
      onHandedIn()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  })



  return (
    <>
      <div className="flex-1">
        <section className="bg-field px-5 py-8 sm:px-8">
          <h1 ref={heading} tabIndex={-1} className="text-3xl font-bold outline-none">
            {unanswered.length > 0 ? `還有 ${unanswered.length} 題沒答` : `${exam.questions.length} 題都答了`}
          </h1>
          <ol className="mt-6 grid grid-cols-5 gap-2">
            {exam.questions.map((_, position) => {
              const isEmpty = unanswered.includes(position)
              return (
                <li key={position}>
                  <Button
                    variant="outline"
                    className={cn('h-12 w-full text-base tabular-nums', isEmpty ? 'border-2 border-dashed border-foreground' : 'border-transparent bg-foreground/15 shadow-none')}
                    aria-label={`第 ${position + 1} 題，${isEmpty ? '還沒答' : '答了，可以改'}`}
                    onClick={unlessDoubleTap(() => onChanged(goTo(exam, position)))}
                  >
                    {position + 1}
                  </Button>
                </li>
              )
            })}
          </ol>
        </section>
      </div>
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
  const remembered = rememberedBetween(right.length, exam)
  const { data: summary } = useSummary()
  const firmCount = summary?.firmCount ?? 0
  const expectsMore = summary !== undefined && remembered !== null && isFarBelow(remembered.most / (exam.learnedCount ?? 1), summary)
  const review = useReviewTomorrow(onScheduled)
  const position = results.findIndex(({ id }) => id === exam.id)
  const gain = position < 0 ? null : gainOverLast(results.slice(position))
  return (
    <>
      <RoundHeader leaveTo={leaveTo} label="小考進度" done={1} total={1} remaining={null} onUndo={null} />
      <section className="mx-5 mt-6 mb-10 bg-field px-5 py-10 sm:mx-8 sm:px-8">
        <ScoreTitle ref={heading} right={right.length} total={answers.length} unit="題" />
        {gain !== null && gain > 0 && (
          <IconLine Icon={TrendingUp} className="mt-4 text-lg">
            比上次多 {gain} 題
          </IconLine>
        )}
        {remembered && exam.learnedCount && <RememberedRange {...remembered} learnedCount={exam.learnedCount} firmCount={expectsMore ? firmCount : null} />}
        {expectsMore && <p className="mt-3">沒把握時按「忘了」，記牢的個數會更準。</p>}
        {wrong.length > 0 && (
          <>
            <h2 className="mt-7 text-xl font-bold">答錯的 {wrong.length} 個</h2>
            <ul className="mt-3 divide-y divide-foreground/20 border-y border-foreground/20">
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
                      <p className="mt-1 leading-relaxed">{sentence.translation}</p>
                    </>
                  )}
                </li>
              ))}
            </ul>
          </>
        )}
        {right.length > 0 && (
          <details className="group/fold mt-3">
            <summary className="flex min-h-14 cursor-pointer list-none items-center gap-3 outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">
              <h2 className="flex-1 text-lg group-open/fold:font-bold">答對的 {right.length} 個</h2>
              <ChevronDown aria-hidden className="size-5 shrink-0 group-open/fold:rotate-180" />
            </summary>
            <ul className="divide-y divide-foreground/20 border-y border-foreground/20">
              {right.map(({ wordId, headword, meaning }) => (
                <li key={wordId} className="py-2">
                  <WordMeaning headword={headword} meaning={meaning} />
                </li>
              ))}
            </ul>
          </details>
        )}
        {exam.scheduled && (
          <div role="status" className="mt-5">
            <IconLine Icon={CalendarCheck}>明天會先複習這幾個</IconLine>
          </div>
        )}
        {review.error && (
          <p role="alert" className="mt-5 text-destructive">
            {review.error.message}
          </p>
        )}
        <div className="mt-7 flex flex-wrap gap-3">
          {wrong.length > 0 && (
            <Button asChild className={wideButton}>
              <Link to="/practice/exam">練這 {wrong.length} 個</Link>
            </Button>
          )}
          {wrong.length > 0 && !exam.scheduled && (
            <Button variant="outline" className={wideButton} disabled={review.isPending} onClick={() => review.mutate(wrong.map(({ wordId }) => wordId))}>
              明天複習這 {wrong.length} 個
            </Button>
          )}
          <Button asChild variant={wrong.length > 0 ? 'outline' : 'default'} className={wideButton}>
            <Link to="/">回到今天</Link>
          </Button>
          <Button variant="outline" className={wideButton} onClick={onLeft}>
            再考一次
          </Button>
        </div>
      </section>
    </>
  )
}

function RememberedRange({ fewest, most, learnedCount, firmCount }: { fewest: number; most: number; learnedCount: number; firmCount: number | null }) {
  const place = (count: number) => `${Math.min(100, (count / learnedCount) * 100)}%`
  return (
    <div className="mt-6">
      <p className="flex flex-wrap items-baseline justify-between gap-x-4">
        <span className="font-bold">
          大約記得 {fewest} 到 {most} 個
        </span>
        <span className="text-muted-foreground">學過 {learnedCount} 個</span>
      </p>
      <div aria-hidden className="relative mt-2 h-4 bg-background">
        <span className="absolute inset-y-0 bg-foreground/45" style={{ left: place(fewest), width: place(most - fewest) }} />
        {firmCount !== null && <span className="absolute -inset-y-1 w-1 -translate-x-1/2 bg-foreground" style={{ left: place(firmCount) }} />}
      </div>
      {firmCount !== null && <p className="mt-2 text-right">「記牢了」有 {firmCount} 個</p>}
    </div>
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

import { useEffect, useRef, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { BookOpen, CalendarDays, CloudOff, History, ListChecks, Moon, RotateCcw, Sparkles, Sunrise, TrendingUp } from 'lucide-react'
import { Link, useLocation } from 'react-router'
import { ExtraWordsButton } from '@/components/extra-words-button'
import { FinishHero } from '@/components/finish-hero'
import { IconLine } from '@/components/icon-line'
import { ReviewStyleSelect } from '@/components/review-style-select'
import { RowLink } from '@/components/row-link'
import { Button } from '@/components/ui/button'
import { preloadAudio } from '@/lib/audio-cache'
import { isAutoPlayOn } from '@/lib/auto-play'
import { saveLater, useOutbox, waitingText } from '@/lib/outbox'
import { api } from '@/lib/api'
import { recordStep } from '@/lib/pace'
import { studyDay } from '@/lib/kept-today'
import { hasChosenReviewStyle, isTodayQuiet, keepTodayQuiet, promptFor, reviewStyle } from '@/lib/review-style'
import { useDoubleTapGuard } from '@/lib/use-double-tap'
import { useReturnAfterLongAway } from '@/lib/use-return'
import { useTopOfScreen } from '@/lib/use-top-of-screen'
import { cn } from '@/lib/utils'
import { canLearnMore, describeBacklog, describeFirstWeek, describeJourney, describeLaterReviews, describeMissed, describeRecalledAgain, describeTomorrow, describeWeek, hasFinishedBook, inRound, looksBackToday, overcomeWords, useSummary, wordsLeft } from '@/lib/summary'
import { FinishedLink, footerButton, roundFooter } from '@/features/learned/question-stage'
import { EpisodeAhead, PagesInBook } from '@/features/today/assignment'
import { PracticeOffer } from '@/features/today/practice-offer'
import { createUUID } from '@/lib/uuid'
import { Card, type Choice } from './card'
import { FinishedSections } from './finished-sections'
import { forgetOpenCard, keepSession, keepSteps, keptSession, keptSteps, loadSession, wasCardOpen } from './kept-session'
import { RoundFrame } from './round-frame'
import { RoundHeader } from './round-header'
import {
  addStep,
  afterKnown,
  afterLearning,
  afterPostponed,
  afterRating,
  answered,
  onNewDay,
  progress,
  replacementFor,
  isLastTry,
  returnsIn,
  undoStep,
  withNextReview,
  type NextReview,
  type QueueItem,
  type Rating,
  type Session,
  type Step,
  placeAmongNew,
  wordsPending,
} from './session'
import { postponementPath } from '@/features/book/api'
import { useKeptTomorrow } from './use-kept-tomorrow'

const preloadedCards = 4
const daysBeforeVariety = 14
const manyKnown = 3
const mostFigures = 3

const ratings: Choice[] = [
  { value: 'forgot', label: '忘了', shortcut: '1' },
  { value: 'recalled', label: '想起來了', shortcut: '2' },
  { value: 'easy', label: '很熟', shortcut: '3' },
]

function ratingsFor(item: QueueItem): Choice[] {
  const { next } = item
  const isAskedAgain = next === null && (item.missedToday ?? 0) > 0
  const sameDay = isAskedAgain || (next !== null && next.easy === next.recalled)
  return ratings
    .filter(({ value }) => !(sameDay && value === 'easy'))
    .map((rating) => ({ ...rating, hint: returnsIn(rating.value, next, isLastTry(item)) }))
}

export function StudyPage() {
  const [round, setRound] = useState(1)
  const isReopened = useLocation().key === 'default'
  const queue = useQuery({
    queryKey: ['queue', round],
    queryFn: () => loadSession(isReopened && round === 1),
    networkMode: 'always',
    staleTime: Infinity,
    gcTime: 0,
  })
  useReturnAfterLongAway(() => {
    const isRoundFinished = keptSession()?.pending.length === 0
    if (isRoundFinished) return
    void api('/session').then(() => setRound((current) => current + 1), () => undefined)
  })
  if (!queue.isSuccess) {
    return (
      <main className="mx-auto flex min-h-dvh max-w-2xl flex-col">
        <RoundFrame query={queue} />
      </main>
    )
  }
  return <Round key={round} opening={queue.data} onNextRound={() => setRound(round + 1)} />
}

function reviewPathOf({ word }: QueueItem) {
  return `/words/${word.id}/reviews/${createUUID()}`
}

function Round({ opening, onNextRound }: { opening: Session; onNextRound: () => void }) {
  const [session, setSession] = useState(opening)
  const [turn, setTurn] = useState(0)
  const [steps, setSteps] = useState(keptSteps)
  const [restored, setRestored] = useState(() => wasCardOpen(opening.pending[0]?.word.id))
  const [style] = useState(reviewStyle)
  const [isQuiet, setIsQuiet] = useState(isTodayQuiet)
  const outbox = useOutbox()
  const shownAt = useRef(0)
  const day = useRef(studyDay())
  const current = session.pending[0]
  const lastStep = steps.at(-1)
  const prompt = current ? promptFor(current, style, { isQuiet }) : 'word'

  useEffect(() => keepSession(session), [session])
  useEffect(() => keepSteps(steps), [steps])
  useEffect(forgetOpenCard, [])

  useEffect(() => {
    shownAt.current = performance.now()
  }, [turn])

  useEffect(() => {
    const upcoming = session.pending.slice(0, preloadedCards).filter(({ word }) => word.audio)
    void preloadAudio(
      upcoming.map(({ word }) => word.track),
      isAutoPlayOn() || (style === 'mixed' && !isQuiet),
    )
  }, [session.pending, style, isQuiet])

  function advance(next: Session, nextSteps: Step[], isRestored = false) {
    setSession(next)
    setSteps(nextSteps)
    setRestored(isRestored)
    setTurn((previous) => previous + 1)
  }

  function stayQuiet() {
    keepTodayQuiet()
    setIsQuiet(true)
  }

  function today() {
    if (day.current === studyDay()) return { session, steps }
    day.current = studyDay()
    return { session: onNewDay(session), steps: [] }
  }

  function learned(item: QueueItem) {
    const { session, steps } = today()
    recordStep((performance.now() - shownAt.current) / 1000)
    saveLater(`/words/${item.word.id}/card`, 'PUT')
    advance(afterLearning(session), addStep(steps, { item, rating: null, reviewPath: null }))
  }

  function known(item: QueueItem) {
    const { session, steps } = today()
    recordStep((performance.now() - shownAt.current) / 1000)
    const reviewId = createUUID()
    saveLater(`/words/${item.word.id}/known/${reviewId}`, 'PUT')
    const step: Step = { item, rating: 'easy', reviewPath: `/words/${item.word.id}/reviews/${reviewId}`, replacedBy: replacementFor(session) }
    advance(afterKnown(session), addStep(steps, step))
  }

  function postponed(item: QueueItem) {
    const { session, steps } = today()
    saveLater(postponementPath(item.word.id), 'PUT')
    advance(afterPostponed(session), addStep(steps, { item, rating: null, reviewPath: null, replacedBy: replacementFor(session), isPostponed: true }))
  }

  function rated(item: QueueItem, rating: Rating) {
    const { session, steps } = today()
    recordStep((performance.now() - shownAt.current) / 1000)
    const reviewPath = reviewPathOf(item)
    saveLater<{ next: NextReview }>(reviewPath, 'PUT', { rating }, ({ next }) => {
      setSession((latest) => withNextReview(latest, reviewPath, next))
      setSteps((latest) => latest.map((step) => ({ ...step, item: answered(step.item, reviewPath, next) })))
    })
    advance(afterRating(session, rating, reviewPath), addStep(steps, { item, rating, reviewPath }))
  }

  function undo(step: Step) {
    if (step.reviewPath) saveLater(step.reviewPath, 'DELETE')
    if (step.isPostponed) saveLater(postponementPath(step.item.word.id), 'DELETE')
    advance(undoStep(session, step), steps.slice(0, -1), true)
  }

  return (
    <main className="mx-auto flex min-h-dvh max-w-2xl flex-col [&>div>.col-span-full]:bg-field">
      <RoundHeader
        label="這一輪的進度"
        done={progress(session)}
        total={1}
        remaining={current && (current.mode === 'learn' ? <NewWordPlace {...placeAmongNew(session)} /> : `還剩 ${wordsPending(session)} 個`)}
        undoLabel={lastStep?.reviewPath === null && !lastStep.isPostponed ? '上一個' : '復原'}
        onUndo={lastStep ? () => undo(lastStep) : null}
      />
      {outbox.stuck && (
        <div role="status" className="bg-field px-5 pb-3 sm:px-8">
          <IconLine Icon={CloudOff}>{outbox.isStorageFull ? waitingText(outbox) : `現在連不上網站，${outbox.waiting} 筆紀錄先存在這台裝置`}</IconLine>
        </div>
      )}
      {(lastStep?.isPostponed || lastStep?.replacedBy !== undefined) && (
        <p role="status" className="bg-field px-5 pb-3 text-muted-foreground sm:px-8">
          <span lang="en">{lastStep.item.word.headword}</span> {lastStep.isPostponed ? '放到最後再學' : '記成早就會了'}
          {lastStep.replacedBy !== undefined && '，補一個新單字'}
        </p>
      )}
      {lastStep?.rating === 'forgot' && (
        <p role="status" className="bg-field px-5 pb-3 text-muted-foreground sm:px-8">
          {current?.word.id === lastStep.item.word.id ? (
            '沒關係，這個單字再問一次。'
          ) : (
            <>
              <span lang="en">{lastStep.item.word.headword}</span> {isLastTry(lastStep.item) ? '明天' : '等一下'}會再問一次。
            </>
          )}
        </p>
      )}
      {current ? (
        <Card
          key={turn}
          item={current}
          choices={ratingsFor(current)}
          startRevealed={restored}
          fillsScreen
          clue={prompt === 'sound' ? 'sound' : 'word'}
          withSentence={prompt === 'sentence'}
          onShowWord={stayQuiet}
          onLearned={() => learned(current)}
          onKnown={() => known(current)}
          onPostponed={session.spare.length > 0 && !current.postponed ? () => postponed(current) : undefined}
          onRated={(rating) => rated(current, rating)}
        />
      ) : (
        <Finished learned={session.learned} recalled={session.recalled} known={session.known} hasPassedDayStart={(session.doneBefore ?? 0) > 0} onNextRound={onNextRound} />
      )}
    </main>
  )
}

function NewWordPlace({ place, total }: ReturnType<typeof placeAmongNew>) {
  return (
    <span className="block bg-foreground px-2 py-0.5 font-bold text-background">
      新單字 {place} <span className="font-normal">/ {total}</span>
    </span>
  )
}

type FinishedProps = { learned: number; recalled: number; known: number; hasPassedDayStart: boolean; onNextRound: () => void }

function Finished({ learned, recalled, known, hasPassedDayStart, onNextRound }: FinishedProps) {
  const queryClient = useQueryClient()
  const heading = useTopOfScreen()
  const unlessDoubleTap = useDoubleTapGuard(null)
  const summary = useSummary()
  const { waiting, stuck } = useOutbox()
  useEffect(() => {
    if (waiting > 0) return
    void queryClient.invalidateQueries({ queryKey: ['summary'] })
    void queryClient.invalidateQueries({ queryKey: ['sections'] })
    void queryClient.invalidateQueries({ queryKey: ['readings'] })
    void queryClient.invalidateQueries({ queryKey: ['learned'] })
  }, [queryClient, waiting])

  useKeptTomorrow(summary)

  const upToDate = waiting === 0 && summary.isSuccess && summary.fetchStatus === 'idle' ? summary.data : null
  const isOffline = stuck || summary.isError || summary.fetchStatus === 'paused'
  const firstWeek = upToDate && looksBackToday(upToDate) && describeFirstWeek(upToDate.firstWeek)
  const missed = upToDate && describeMissed(upToDate)
  const week = upToDate && describeWeek(upToDate)
  const recalledAgain = upToDate && describeRecalledAgain(upToDate)
  const overcome = upToDate && overcomeWords(upToDate)
  const remaining = upToDate ? inRound(upToDate) : 0
  const [canChooseStyle] = useState(() => !hasChosenReviewStyle())
  const offersStyle = canChooseStyle && upToDate !== null && upToDate.activeDayCount >= daysBeforeVariety
  const left = upToDate && learned > 0 ? wordsLeft(upToDate) : 0
  const finishedBook = learned + known > 0 && upToDate && hasFinishedBook(upToDate) ? upToDate : null
  const results = [learned > 0 && `學了 ${learned} 個新單字`, recalled > 0 && `想起 ${recalled} 個單字`, known > 0 && `${learned + recalled > 0 ? '另外' : '有'} ${known} 個早就會了`].filter(Boolean)
  const canRest = remaining === 0 || hasPassedDayStart || upToDate?.roundFinished === true
  const nextRound = upToDate?.roundFinished && upToDate.reviewsInRound > 0 ? `再複習 ${upToDate.reviewsInRound} 個` : '再做一輪'
  const figures = [
    { count: finishedBook ? finishedBook.wordCount : 0, name: '全書單字' },
    { count: recalled, name: '想起來' },
    { count: learned, name: recalled > learned ? '其中新單字' : '新單字' },
    { count: known, name: '早就會' },
  ]
    .filter(({ count }) => count > 0)
    .slice(0, mostFigures)
  const praise = overcome ? (
    <IconLine Icon={Sparkles}>
      以前常忘的{' '}
      <strong lang="en">{overcome.named.join(', ')}</strong>
      {overcome.others > 0 && ` 和另外 ${overcome.others} 個`}，今天想起來了
    </IconLine>
  ) : (
    (recalledAgain || week) && <IconLine Icon={TrendingUp}>{recalledAgain ?? week}</IconLine>
  )
  return (
    <>
      <FinishHero
        ref={heading}
        title={finishedBook ? '整本書學完了' : isOffline || !canRest ? '這一輪做完了' : '今天的份做完了'}
        figures={figures}
        spoken={results.length > 0 ? `今天${results.join('，')}。` : ''}
        fillsScreen={isOffline}
      />
      <div className={cn('space-y-3 px-5 pt-5 pb-7 text-lg empty:hidden sm:px-8', !isOffline && 'flex-1')}>
        {isOffline && (
          <RowLink to="/book" Icon={BookOpen} className="border-b-0">
            讀短文或查單字
          </RowLink>
        )}
        {canRest && upToDate && (
          <div className="space-y-4 pb-3">
            {remaining === 0 && !finishedBook && !hasPassedDayStart && <IconLine Icon={Sunrise}>{describeTomorrow(upToDate)}</IconLine>}
            <PracticeOffer summary={upToDate} isOnField={false} />
          </div>
        )}
        {hasPassedDayStart && <IconLine Icon={Moon}>過了凌晨 4 點，算新的一天。{remaining > 0 && '新的一輪睡醒再做就好。'}</IconLine>}
        {finishedBook && (
          <p>
            {describeJourney(finishedBook)}。{describeLaterReviews(finishedBook)}
          </p>
        )}
        {upToDate && learned > 0 && <PagesInBook pages={upToDate.pagesToday} />}
        {upToDate && !finishedBook && (
          <>
            {canRest && <EpisodeAhead summary={upToDate} />}
            {left > 0 && (
              <div className="flex flex-wrap items-center gap-x-3">
                <progress className="book-progress min-w-32 flex-1" aria-label="全書進度" max={upToDate.wordCount} value={upToDate.learnedCount} />
                <p>全書還剩 {left} 個</p>
              </div>
            )}
            {upToDate.sectionsFinished.length > 0 && <FinishedSections affixes={upToDate.sectionsFinished} />}
            {learned > 0 && remaining === 0 && (upToDate.carriedOverToday ?? 0) > 0 && <IconLine Icon={History}>有 {upToDate.carriedOverToday} 個新單字之前看過，今天才回想</IconLine>}
            {missed && <IconLine Icon={RotateCcw}>{missed}</IconLine>}
            {praise}
            {firstWeek && <IconLine Icon={CalendarDays}>{firstWeek}</IconLine>}
            {remaining > 0 && !hasPassedDayStart && upToDate.reviewsDue > 0 && <p>{describeBacklog(upToDate)}</p>}
            {known >= manyKnown && upToDate.notIntroduced > 0 && (
              <RowLink to="/book/known" Icon={ListChecks} className="border-t">
                一次挑出早就會的單字
              </RowLink>
            )}
          </>
        )}
        {upToDate && ((canRest && remaining > 0) || finishedBook || canLearnMore(upToDate)) && (
          <div className="flex flex-wrap gap-3 pt-2">
            {canRest && remaining > 0 && (
              <Button variant="outline" className="h-auto min-h-14 w-full px-8 py-3 text-lg whitespace-normal sm:w-auto" onClick={onNextRound}>
                {nextRound}
              </Button>
            )}
            {finishedBook && (
              <Button asChild variant="outline" className="h-auto min-h-14 w-full px-8 py-3 text-lg whitespace-normal sm:w-auto">
                <Link to="/calendar">看記得多少</Link>
              </Button>
            )}
            {canLearnMore(upToDate) && <ExtraWordsButton summary={upToDate} onAdded={onNextRound} />}
          </div>
        )}
        {offersStyle && <ReviewStyleSelect />}
      </div>
      <footer className={cn(roundFooter, 'mt-auto flex flex-wrap gap-3')}>
        <FinishedLink to="/" variant={canRest ? 'default' : 'outline'}>
          回到今天
        </FinishedLink>
        {!canRest && (
          <Button className={footerButton} onClick={unlessDoubleTap(onNextRound)}>
            {nextRound}
          </Button>
        )}
      </footer>
    </>
  )
}

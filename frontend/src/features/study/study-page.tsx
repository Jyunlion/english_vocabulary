import { useEffect, useRef, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, useLocation } from 'react-router'
import { AutoPlayToggle } from '@/components/auto-play-toggle'
import { ExtraWordsButton } from '@/components/extra-words-button'
import { ReviewStyleSelect } from '@/components/review-style-select'
import { QueryState } from '@/components/query-state'
import { Button } from '@/components/ui/button'
import { preloadAudio } from '@/lib/audio-cache'
import { hasChosenAutoPlay, isAutoPlayOn } from '@/lib/auto-play'
import { saveLater, useOutbox, waitingText } from '@/lib/outbox'
import { api } from '@/lib/api'
import { recordStep } from '@/lib/pace'
import { studyDay } from '@/lib/kept-today'
import { hasChosenReviewStyle, isTodayQuiet, keepTodayQuiet, promptFor, reviewStyle } from '@/lib/review-style'
import { useReturnAfterLongAway } from '@/lib/use-return'
import { canLearnMore, describeBacklog, describeFirstWeek, describeJourney, describeLaterReviews, describeMissed, describePagesToday, describeRecalledAgain, describeWeek, hasFinishedBook, inRound, looksBackToday, overcomeWords, reviewsTomorrow, useSummary, wordsLeft } from '@/lib/summary'
import { PracticeOffer } from '@/features/today/practice-offer'
import { createUUID } from '@/lib/uuid'
import { Card, type Choice } from './card'
import { FinishedSections } from './finished-sections'
import { forgetOpenCard, keepSession, keepSteps, keptSession, keptSteps, loadSession, wasCardOpen } from './kept-session'
import { LeaveLink } from './leave-link'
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
  stepsLeft,
  undoStep,
  withNextReview,
  type NextReview,
  type QueueItem,
  type Rating,
  type Session,
  type Step,
} from './session'
import { postponementPath } from '@/features/book/api'
import { useKeptTomorrow } from './use-kept-tomorrow'

const preloadedCards = 4
const daysBeforeVariety = 14
const manyKnown = 3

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
      <main className="mx-auto max-w-2xl px-5 py-6">
        <LeaveLink />
        <div className="mt-6">
          <QueryState query={queue}>{() => null}</QueryState>
        </div>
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
    <main className="mx-auto flex min-h-dvh max-w-2xl flex-col">
      <RoundHeader
        label="這一輪的進度"
        done={progress(session)}
        total={1}
        remaining={current ? `還剩 ${stepsLeft(session)} 步` : null}
        undoLabel={lastStep?.reviewPath === null && !lastStep.isPostponed ? '上一個' : '復原'}
        onUndo={lastStep ? () => undo(lastStep) : null}
      />
      {outbox.stuck && (
        <p role="status" className="px-5 pb-3 sm:px-8">
          {waitingText(outbox)}你可以繼續學。
        </p>
      )}
      {(lastStep?.isPostponed || lastStep?.replacedBy !== undefined) && (
        <p role="status" className="px-5 pb-3 text-muted-foreground sm:px-8">
          <span lang="en">{lastStep.item.word.headword}</span> {lastStep.isPostponed ? '放到最後，其他單字學完才會出現' : '記成早就會了'}{lastStep.replacedBy === undefined ? '。' : '，換一個新的單字。'}
        </p>
      )}
      {lastStep?.rating === 'forgot' && (
        <p role="status" className="px-5 pb-3 text-muted-foreground sm:px-8">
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
          clue={prompt === 'sound' ? 'sound' : 'word'}
          withSentence={prompt === 'sentence'}
          onShowWord={stayQuiet}
          onLearned={() => learned(current)}
          onKnown={() => known(current)}
          onPostponed={session.spare.length > 0 && !current.postponed ? () => postponed(current) : undefined}
          onRated={(rating) => rated(current, rating)}
        />
      ) : (
        <Finished hasSound={opening.pending.some(({ word }) => word.audio)} learned={session.learned} recalled={session.recalled} known={session.known} repeated={session.repeated ?? 0} hasPassedDayStart={(session.doneBefore ?? 0) > 0} onNextRound={onNextRound} />
      )}
    </main>
  )
}

type FinishedProps = { hasSound: boolean; learned: number; recalled: number; known: number; repeated: number; hasPassedDayStart: boolean; onNextRound: () => void }

function Finished({ hasSound, learned, recalled, known, repeated, hasPassedDayStart, onNextRound }: FinishedProps) {
  const queryClient = useQueryClient()
  const summary = useSummary()
  const { waiting, stuck } = useOutbox()
  useEffect(() => {
    if (waiting > 0) return
    void queryClient.invalidateQueries({ queryKey: ['summary'] })
    void queryClient.invalidateQueries({ queryKey: ['sections'] })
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
  const [canChooseAutoPlay] = useState(() => hasSound && !hasChosenAutoPlay())
  const [canChooseStyle] = useState(() => !hasChosenReviewStyle())
  const offersStyle = canChooseStyle && upToDate !== null && upToDate.activeDayCount >= daysBeforeVariety
  const offersAutoPlay = canChooseAutoPlay && (isOffline || upToDate !== null) && !offersStyle
  const left = upToDate && learned > 0 ? wordsLeft(upToDate) : 0
  const finishedBook = learned + known > 0 && upToDate && hasFinishedBook(upToDate) ? upToDate : null
  const results = [learned > 0 && `學了 ${learned} 個新單字`, recalled > 0 && `想起 ${recalled} 個單字`, known > 0 && `${learned + recalled > 0 ? '另外' : '有'} ${known} 個早就會了`].filter(Boolean)
  const canRest = remaining === 0 || hasPassedDayStart || upToDate?.roundFinished === true
  const nextRound = remaining > 0 && (
    <Button variant={canRest ? 'outline' : 'default'} className="h-auto min-h-14 w-full px-8 py-3 text-lg whitespace-normal sm:w-auto" onClick={onNextRound}>
      再做一輪
    </Button>
  )
  return (
    <section className="mx-5 mt-6 bg-field px-5 py-10 sm:mx-8 sm:px-8">
      <h1 className="text-3xl font-bold">{finishedBook ? '整本書學完了' : isOffline || remaining > 0 ? '這一輪做完了' : '今天的份做完了'}</h1>
      {finishedBook && <p className="mt-3 text-lg">{describeJourney(finishedBook)}</p>}
      {finishedBook && <p className="mt-3 text-lg">接下來不用再學新的，每天打開做完複習就好{finishedBook.dueTomorrow > 0 && `，明天是 ${reviewsTomorrow(finishedBook)} 個`}。{describeLaterReviews(finishedBook)}</p>}
      {results.length > 0 && <p className="mt-3 text-lg">今天{results.join('，')}。{upToDate && learned > 0 && describePagesToday(upToDate)}</p>}
      {hasPassedDayStart && (
        <p className="mt-3 text-lg">
          過了凌晨 4 點，已經算新的一天，4 點以前做的算前一天。{remaining > 0 && '新的這一天還有一輪，睡醒再做就好。'}
        </p>
      )}
      {upToDate && learned > 0 && remaining === 0 && (upToDate.carriedOverToday ?? 0) > 0 && <p className="mt-3 text-lg">之前看過、還沒回想的 {upToDate.carriedOverToday} 個，也算在今天的新單字裡。</p>}
      {known >= manyKnown && upToDate && upToDate.notIntroduced > 0 && (
        <p className="mt-3 text-lg">
          早就會的可以
          <Link to="/book/known" className="inline-flex min-h-11 items-center underline underline-offset-4">
            一次挑出來
          </Link>
          ，不用等它們一個一個出現。
        </p>
      )}
      {repeated > 0 && <p className="mt-3 text-lg">想起的單字裡，有 {repeated} 個在書裡又出現一次，也算進學過的個數。</p>}
      <div className="mt-7 flex flex-wrap gap-3">
        <Button asChild variant={canRest ? 'default' : 'outline'} className="h-auto min-h-14 w-full px-8 py-3 text-lg whitespace-normal sm:w-auto">
          <Link to="/">回到今天</Link>
        </Button>
        {nextRound}
        {finishedBook && (
          <Button asChild variant="outline" className="h-auto min-h-14 w-full px-8 py-3 text-lg whitespace-normal sm:w-auto">
            <Link to="/learned">看記得多少</Link>
          </Button>
        )}
        {upToDate && canLearnMore(upToDate) && (
          <ExtraWordsButton summary={upToDate} onAdded={onNextRound} />
        )}
      </div>
      <div className="mt-6">
        {left > 0 && <p className="mt-3 text-lg">整本書還剩 {left} 個單字。</p>}
        {missed && !finishedBook && <p className="mt-3 text-lg">{missed}</p>}
        {recalledAgain && !finishedBook && <p className="mt-3 text-lg">{recalledAgain}</p>}
        {overcome && !finishedBook && (
          <p className="mt-3 text-lg">
            以前常忘的{' '}
            <strong lang="en">{overcome.named.join(', ')}</strong>
            {overcome.others > 0 && ` 和另外 ${overcome.others} 個`}，今天想起來了。
          </p>
        )}
        {firstWeek && !finishedBook && <p className="mt-3 text-lg">{firstWeek}</p>}
        {week && !firstWeek && !overcome && !recalledAgain && !finishedBook && <p className="mt-3 text-lg">{week}</p>}
        {upToDate && !finishedBook && upToDate.sectionsFinished.length > 0 && (
          <FinishedSections affixes={upToDate.sectionsFinished} />
        )}
        {remaining > 0 && upToDate && !finishedBook && !hasPassedDayStart && upToDate.reviewsDue > 0 && (
          <p className="mt-3">{describeBacklog(upToDate)}</p>
        )}
        {offersAutoPlay && (
          <div className="mt-5">
            <AutoPlayToggle />
          </div>
        )}
        {offersStyle && (
          <div className="mt-5">
            <p className="mb-2">每天都一樣會膩的話，可以換個問法：</p>
            <ReviewStyleSelect />
          </div>
        )}
        {canRest && upToDate && <PracticeOffer summary={upToDate} />}
      </div>
    </section>
  )
}

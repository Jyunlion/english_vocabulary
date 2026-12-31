import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Check, CircleHelp, CloudOff, Headphones, Layers, ListTodo, Pointer, Square, TextCursorInput, TriangleAlert, Undo2, Volume2 } from 'lucide-react'
import { Link, useLocation, useParams } from 'react-router'
import { BackLink } from '@/components/back-link'
import { Figures } from '@/components/figures'
import { IconLine } from '@/components/icon-line'
import { QueryState } from '@/components/query-state'
import { SideColumn } from '@/components/side-column'
import { RowLink } from '@/components/row-link'
import { Steady } from '@/components/steady'
import { Button } from '@/components/ui/button'
import { WordGloss } from '@/components/word/word-gloss'
import { drawCloze, fewestBlanksIn, keptCloze } from '@/features/learned/cloze'
import { doneToday, practiceLeft, readingPath } from '@/features/learned/kept-practice'
import { emptyPlaces } from '@/features/learned/blanks'
import { keptGaps } from '@/features/learned/gaps'
import { keptAttempt, missedQuestions } from '@/features/learned/kept-questions'
import { meaningOf, noGlosses, useGlosses, useGlossList } from '@/lib/glosses'
import { canMove } from '@/lib/motion'
import { useOutbox } from '@/lib/outbox'
import { usePageTitle } from '@/lib/page-title'
import { useDoubleTapGuard } from '@/lib/use-double-tap'
import { canReadAloud, useReadAloud } from '@/lib/use-read-aloud'
import { useIsWide } from '@/lib/use-is-wide'
import { useSummary } from '@/lib/summary'
import { cn } from '@/lib/utils'
import { wholeWord } from '@/lib/word-forms'
import { OwnArticleTools } from './delete-article'
import { fromCalendar, fromLearned, fromReading, fromStudy, fromToday, learnedFirst, useMarkFinished, useReading, useReadings, useReadingWords, type Paragraph, type Reading, type ReadingOrigin, type ReadingTitle, type StudiedWord } from './api'
import { ExerciseRow, type Progress } from './exercise-row'
import { blocksOf, sheetsOf } from './genre'
import { GenreSheet } from './genre-sheet'
import { ReadingParagraph } from './reading-paragraph'
import { rememberStarted, savedPlace, savePlace } from './reading-place'
import { ForgottenWords } from './forgotten-words'
import { AwaitedEpisode } from './awaited-episode'
import { LikeButton } from './like-button'
import { isPlausible, startReadingClock, type ReadingClock } from './reading-clock'
import { describeReadingTime, readingFigures, roundedWords } from './reading-record'
import { episodeAfter, episodeBefore, episodeOf, episodesToday, hasRecap, isEpisode, rememberEpisode, nextStory, passedStories, storiesLike, suggestedStories } from './stories'
import { savedIn, useSavedWords, waitingWords } from './saved-words'
import { bookWordLine, notLearnedLine } from './lookup-text'
import { WordLookup, type Tapped } from './word-lookup'

const origins: Record<string, { to: string; label: string } | undefined> = {
  [fromToday.from]: { to: '/', label: '今天' },
  [fromLearned.from]: { to: '/learned', label: '練習' },
  [fromStudy.from]: { to: '/study', label: '回去學習' },
  [fromCalendar.from]: { to: '/calendar', label: '紀錄' },
}
const toolClass = 'flex min-h-16 flex-col items-center justify-center gap-1 px-1 py-2 text-center text-sm leading-tight font-medium outline-none hover:bg-foreground/5 focus-visible:ring-[3px] focus-visible:ring-ring/50'
const toolRowClass = 'flex min-h-12 w-full items-center gap-3 rounded-md border bg-background px-4 py-2 text-left font-medium shadow-xs outline-none hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring/50'
const topMargin = 80
const spaceAbovePanel = 16
const scrollSettledMs = 200

function originOf(from = '') {
  if (from.startsWith('/book/')) return { to: from, label: '這一組單字' }
  return origins[from] ?? { to: '/book', label: '全書' }
}

function paragraphsIn(body: HTMLElement | null) {
  return [...(body?.querySelectorAll('[data-paragraph]') ?? [])]
}

function isLaterEpisode(reading: Reading) {
  return isEpisode(reading) && episodeOf(reading) > 1
}

export function ReadingPage() {
  const { readingId = '' } = useParams()
  const { state } = useLocation() as { state: ReadingOrigin | null }
  const back = originOf(state?.from)
  const reading = useReading(readingId)
  usePageTitle(reading.data?.title)
  const loading = [useReadingWords(readingId), useGlossList(), useReadings(reading.data !== undefined && isLaterEpisode(reading.data))]
  return (
    <>
      <BackLink to={back.to} label={back.label} />
      <QueryState query={reading}>
        {(data) => (
          <Steady key={data.id} until={loading}>
            <Article reading={data} focus={state?.focus} resumes={state?.resumes} />
          </Steady>
        )}
      </QueryState>
    </>
  )
}

function Article({ reading, focus, resumes = false }: { reading: Reading; focus?: string; resumes?: boolean }) {
  const { id, title, translation, page, extra, own, finished, paragraphs, slips = [] } = reading
  const isWide = useIsWide()
  const glosses = useGlosses()
  const { learnedCount, notLearned } = useOwnArticleWords(reading)
  const forgottenLately = useForgottenLately(id)
  const { data: readings } = useReadings()
  const isFirstRead = readings?.every((other) => !other.finished) ?? false
  const [lookup, setLookup] = useState<{ text: string; tapped?: Tapped } | null>(null)
  const [plain, setPlain] = useState<{ word: string; passage: Paragraph } | null>(null)
  const [place] = useState(() => savedPlace(id))
  const body = useRef<HTMLDivElement>(null)
  const { read, stop, reading: readingAloud, failed } = useReadAloud()
  const focusedParagraph = focus ? paragraphs.findIndex((paragraph) => paragraph.focus?.includes(focus) || wholeWord([focus]).test(paragraph.text)) : -1
  const openedAt = resumes && place < paragraphs.length ? place : focusedParagraph
  const texts = paragraphs.map(({ text }) => text)
  const sheets = useMemo(() => sheetsOf(reading), [reading])
  const words = roundedWords(reading)

  useEffect(() => {
    if (openedAt > 0) paragraphsIn(body.current)[openedAt].scrollIntoView({ block: 'start' })
  }, [openedAt])

  useEffect(() => {
    if (focusedParagraph > 0) return
    function rememberPlace() {
      const current = paragraphsIn(body.current).findIndex((paragraph) => paragraph.getBoundingClientRect().bottom > topMargin)
      if (current >= 0) savePlace(id, current)
      if (!finished) rememberStarted(id)
    }
    let settling: number | undefined
    function onScroll() {
      window.clearTimeout(settling)
      settling = window.setTimeout(rememberPlace, scrollSettledMs)
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      window.clearTimeout(settling)
      window.removeEventListener('scroll', onScroll)
    }
  }, [id, finished, focusedParagraph])

  const clock = useRef<ReadingClock | null>(null)
  useEffect(() => {
    if (finished) return
    const started = startReadingClock(id)
    clock.current = started
    return started.stop
  }, [id, finished])

  const [knowsStorySoFar] = useState(() => isEpisode(reading) && episodesToday().includes(episodeOf(reading) - 1))
  const skipsRecap = knowsStorySoFar && focusedParagraph !== 0 && paragraphs.length > 1 && hasRecap(paragraphs[0])
  useEffect(() => {
    if (isEpisode(reading)) rememberEpisode(reading)
  }, [reading])

  const lookUp = (text: string, tapped?: Tapped) => {
    stop()
    setPlain(null)
    setLookup({ text, tapped })
  }

  const toolStyle = isWide ? toolRowClass : toolClass
  const legend = learnedCount > 0 && <WordLegend learned={learnedCount} notLearned={notLearned.size} />
  const forgotten = <ForgottenWords readingId={id} title="這兩週忘過的：" onLookup={(headword) => lookUp(headword)} className="mt-4" />
  const tools = (
    <>
      {canReadAloud && (
        <button type="button" className={toolStyle} onClick={() => (readingAloud === null ? read(texts, skipsRecap ? 1 : 0, texts.length - 1) : stop())}>
          {readingAloud === null ? <Volume2 aria-hidden className="size-5" /> : <Square aria-hidden className="size-5" fill="currentColor" />}
          {readingAloud === null ? '邊看邊聽' : '停止'}
        </button>
      )}
      {canReadAloud && reading.questions && reading.questions.length > 0 && (
        <Link to={`${readingPath(id)}/listening`} className={toolStyle}>
          <Headphones aria-hidden className="size-5" />
          只用聽的
        </Link>
      )}
      {!finished && <GapsTool reading={reading} className={toolStyle} />}
    </>
  )

  return (
    <article className={cn('lg:grid lg:grid-cols-[minmax(0,1.7fr)_minmax(15rem,1fr)] lg:grid-rows-[auto_1fr] lg:gap-x-10 xl:gap-x-14', (lookup || plain) && 'max-lg:pb-[55dvh]')}>
      <header className="-mx-5 bg-field px-5 pt-6 sm:mx-0 sm:px-8 sm:pt-8 lg:pb-7">
        <h1 lang="en" className="text-[clamp(2rem,10vw,3rem)] leading-[1.1] font-bold text-balance wrap-anywhere">
          {title}
        </h1>
        {translation && <p className="mt-3 text-lg">{translation}</p>}
        <div className="flex flex-wrap items-center gap-x-5 text-muted-foreground tabular-nums">
          {words > 0 && <p className="mt-1">約 {words} 字</p>}
          {!own && !extra && <p className="mt-1">書本第 {page} 頁</p>}
          {isLaterEpisode(reading) && <PreviousEpisode episode={reading} />}
        </div>
        {!isWide && legend}
        {!isWide && forgotten}
        {slips.length > 0 && <IconLine Icon={TriangleAlert} className="mt-3">有 {slips.length} 處介系詞可能接錯</IconLine>}
        {place > 0 && place < paragraphs.length && !resumes && (
          <Button
            className="mt-5 h-auto min-h-12 max-w-full px-5 py-2 text-base whitespace-normal"
            onClick={() => paragraphsIn(body.current)[place].scrollIntoView({ block: 'start' })}
          >
            從上次讀到的地方繼續
          </Button>
        )}
        {!isWide && <div className="mt-5 grid auto-cols-fr grid-flow-col divide-x divide-foreground/15 border-t border-foreground/15 empty:border-0">{tools}</div>}
      </header>
      <SideColumn isPinned className="lg:col-start-2 lg:row-span-2 lg:row-start-1">
        {isWide && (
          <>
            <div className="grid gap-2 empty:hidden">{tools}</div>
            {forgotten}
            {legend}
          </>
        )}
      </SideColumn>
      <div className="min-w-0">
        {isFirstRead && glosses !== noGlosses && (
          <IconLine Icon={Pointer} className="mt-5">
            點一個字，看它的意思
          </IconLine>
        )}
        {failed && (
          <p role="alert" className="mt-3 text-destructive">
            這台裝置現在念不出英文。可以到系統設定確認有沒有英文語音。
          </p>
        )}
        <div ref={body} className="max-w-[36rem] pt-3">
          {sheets.map((sheet) => (
            <GenreSheet key={sheet.first} sheet={sheet}>
              {blocksOf(sheet).map(({ first, shapes, isOnEnvelope }) => {
                const last = first + shapes.length - 1
                const isReadAloud = readingAloud !== null && readingAloud >= first && readingAloud <= last
                return (
                  <ReadingParagraph
                    key={first}
                    title={title}
                    parts={shapes.map((shape, offset) => ({ shape, paragraph: paragraphs[first + offset], slips: slips.filter((slip) => slip.paragraph === first + offset + 1) }))}
                    own={own}
                    notLearned={notLearned}
                    forgotten={forgottenLately}
                    glosses={glosses}
                    isOnEnvelope={isOnEnvelope}
                    isReadAloud={isReadAloud}
                    isFolded={knowsStorySoFar && focusedParagraph !== first && hasRecap(paragraphs[first])}
                    isLookingUp={lookup !== null || plain !== null}
                    onReadAloud={() => (isReadAloud ? stop() : read(texts, first, last))}
                    onLookup={(text, spelled, passage) => lookUp(text, { spelled, passage })}
                    onPlainLookup={(word, passage) => {
                      stop()
                      setLookup(null)
                      setPlain({ word, passage })
                    }}
                  />
                )
              })}
            </GenreSheet>
          ))}
        </div>
        <FinishReading
          reading={reading}
          onLookup={(headword) => lookUp(headword)}
          secondsSpent={() => clock.current?.finish() ?? 0}
          onFinished={() => {
            setLookup(null)
            setPlain(null)
          }}
        />
        {own && <OwnArticleTools article={reading} />}
        {!lookup && !plain && <WayBack isPartWay={focusedParagraph > 0} />}
        {lookup && <WordLookup key={lookup.text} text={lookup.text} tapped={lookup.tapped} onClose={() => setLookup(null)} />}
        {plain && <WordGloss word={plain.word} meaning={meaningOf(glosses, plain.word)} passage={plain.passage} onBookWord={(headword) => lookUp(headword.toLowerCase(), { spelled: plain.word, passage: plain.passage })} onClose={() => setPlain(null)} />}
      </div>
    </article>
  )
}

function WordLegend({ learned, notLearned }: { learned: number; notLearned: number }) {
  return (
    <>
    <p className="sr-only">這篇有 {learned} 個你學過的單字{notLearned > 0 && `，${notLearned} 個還沒學`}</p>
    <p aria-hidden className="mt-2 flex flex-wrap gap-x-6">
      <span>
        <span className={bookWordLine}>學過</span> {learned} 個
      </span>
      {notLearned > 0 && (
        <span>
          <span className={cn(bookWordLine, notLearnedLine)}>還沒學</span> {notLearned} 個
        </span>
      )}
    </p>
    </>
  )
}

function hasBookWords({ paragraphs }: Reading) {
  return paragraphs.some(({ focus }) => focus && focus.length > 0)
}

function headwordsOf(words: StudiedWord[]) {
  return new Set(words.map(({ headword }) => headword.toLowerCase()))
}

function useForgottenLately(id: number) {
  const { data = [] } = useReadingWords(String(id))
  return headwordsOf(data.filter(({ forgottenLately }) => forgottenLately))
}

function useOwnArticleWords({ id, own }: Reading) {
  const { data = [] } = useReadingWords(String(id), own)
  const words = own ? data : []
  const learned = headwordsOf(words.filter(({ status }) => status !== 'new'))
  const notLearned = words.filter(({ headword }) => !learned.has(headword.toLowerCase()))
  return { learnedCount: learned.size, notLearned: headwordsOf(notLearned) }
}

function bringIntoView(panel: HTMLElement, nextSteps: HTMLElement) {
  const { scrollPaddingBottom } = getComputedStyle(document.documentElement)
  const room = window.innerHeight - (parseFloat(scrollPaddingBottom) || 0) - spaceAbovePanel
  const fits = (element: HTMLElement) => element.getBoundingClientRect().height <= room
  const behavior = canMove() ? 'smooth' : 'auto'
  if (fits(nextSteps)) nextSteps.scrollIntoView({ block: 'nearest', behavior })
  else panel.scrollIntoView({ block: fits(panel) ? 'start' : 'end', behavior })
}

type FinishReadingProps = { reading: Reading; onLookup: (text: string) => void; secondsSpent: () => number; onFinished: () => void }

function FinishReading({ reading, onLookup, secondsSpent, onFinished }: FinishReadingProps) {
  const { stuck } = useOutbox()
  const { state } = useLocation() as { state: ReadingOrigin | null }
  const markFinished = useMarkFinished()
  const [canUndo, setCanUndo] = useState(false)
  const unlessDoubleTap = useDoubleTapGuard(reading.finished)
  const isJustFinished = reading.finished && canUndo
  const nextSteps = useRef<HTMLDivElement>(null)
  const panel = useRef<HTMLElement>(null)
  useSummary()

  useEffect(() => {
    if (isJustFinished && panel.current && nextSteps.current) bringIntoView(panel.current, nextSteps.current)
  }, [isJustFinished])

  function finish() {
    onFinished()
    setCanUndo(true)
    const seconds = secondsSpent()
    markFinished(reading.id, true, isPlausible(reading.wordCount ?? 0, seconds) ? seconds : undefined)
  }

  function undo() {
    setCanUndo(false)
    markFinished(reading.id, false)
  }

  if (reading.finished) {
    return (
      <div ref={nextSteps} className="mt-10 scroll-mt-4 scroll-mb-[env(safe-area-inset-bottom)] sm:scroll-mb-4">
        <section ref={panel} aria-label="讀完了" className="-mx-5 scroll-mt-4 scroll-mb-[env(safe-area-inset-bottom)] sm:scroll-mb-4 bg-field px-5 py-6 short:py-4 sm:mx-0 sm:px-8">
          <div className="flex min-h-11 items-center justify-between gap-3">
            <p role="status" className="flex items-center gap-3 text-2xl font-bold">
              <span aria-hidden className="grid size-9 place-items-center rounded-full bg-foreground text-background">
                <Check className="size-6" strokeWidth={3} />
              </span>
              讀過了
            </p>
            {canUndo && (
              <Button variant="ghost" className="-mr-3 h-11 text-base hover:bg-foreground/5" onClick={unlessDoubleTap(undo)}>
                <Undo2 aria-hidden />
                復原
              </Button>
            )}
          </div>
          <ReadingTime reading={reading} />
          {stuck && (
            <IconLine Icon={CloudOff} className="mt-3">
              現在連不上網站，紀錄先存在這台裝置，連上後會自動儲存。
            </IconLine>
          )}
          <ForgottenWords readingId={reading.id} title="再看一眼這兩週忘過的：" onLookup={onLookup} withMeanings className="mt-4" />
          <div className="mt-6 flex flex-wrap items-center gap-3 short:mt-3">
            <Button asChild variant={state?.from === fromStudy.from ? 'outline' : 'default'} className="h-14 min-w-40 flex-1 text-lg sm:flex-none">
              <Link to="/">回到今天</Link>
            </Button>
            <LikeButton reading={reading} />
          </div>
        </section>
        <NextStory after={reading} />
        <PracticeRows>
          <WordPracticeRow reading={reading} />
          <QuestionsRow reading={reading} />
          <GapsRow reading={reading} />
          <ClozeRow reading={reading} />
        </PracticeRows>
      </div>
    )
  }
  return (
    <div className="mt-10">
      <Button className="h-14 w-full text-lg sm:w-56" onClick={finish}>
        讀完了
      </Button>
      <PracticeRows>
        <QuestionsRow reading={reading} />
        <ClozeRow reading={reading} />
      </PracticeRows>
    </div>
  )
}

function PracticeRows({ children }: { children: ReactNode }) {
  return <div className="mt-6 border-t empty:hidden">{children}</div>
}

function ReadingTime({ reading }: { reading: Reading }) {
  const spoken = describeReadingTime(reading)
  if (!spoken) return null
  return (
    <div className="mt-4">
      <Figures isSmall spoken={spoken} figures={readingFigures(reading)} />
    </div>
  )
}

function WayBack({ isPartWay }: { isPartWay: boolean }) {
  const { state } = useLocation() as { state: ReadingOrigin | null }
  if (state?.from !== fromStudy.from || !isPartWay) return null
  return (
    <div className="sticky bottom-(--bottom-nav,0px) bg-background pt-3 pb-[max(1rem,env(safe-area-inset-bottom))]">
      <Button asChild className="h-14 w-full text-lg">
        <Link to="/study">回到單字卡</Link>
      </Button>
    </div>
  )
}

function WordPracticeRow({ reading }: { reading: Reading }) {
  const { data: words = [] } = useReadingWords(String(reading.id))
  const { data: saved } = useSavedWords()
  const practice = readingPath(reading.id)
  const waiting = waitingWords(savedIn(reading, saved))
  const isStarted = practiceLeft(practice) > 0
  if (!hasBookWords(reading) && waiting.length === 0) return null
  const total = learnedFirst(words).length + waiting.length
  return <ExerciseRow to={`${practice}/practice`} Icon={Layers} name="練習這篇的單字" progress={{ total, unit: '個', left: isStarted ? practiceLeft(practice) : total, isDone: !isStarted && doneToday().includes(practice) }} />
}

function QuestionsRow({ reading: { id, questions = [], questionsRight } }: { reading: Reading }) {
  if (questions.length === 0) return null
  const total = questions.length
  const attempt = keptAttempt(id, total)
  const left = total - (attempt?.answers.length ?? 0)
  const isFinished = attempt !== null && left === 0
  const right = isFinished ? total - missedQuestions(attempt, questions).length : (questionsRight ?? undefined)
  return <ExerciseRow to={`${readingPath(id)}/questions`} state={fromReading} Icon={CircleHelp} name="閱讀測驗" progress={{ total, unit: '題', left, isDone: isFinished || (left === total && right !== undefined), right }} />
}

function gapsProgress({ id, gaps = [], gapsRight }: Reading): Progress {
  const total = gaps.length
  const attempt = keptGaps(id, gaps)
  const left = attempt ? emptyPlaces(attempt.answers).length : total
  const isChecked = attempt?.checked ?? false
  const right = isChecked ? gaps.filter(({ answer }, index) => attempt?.answers[index] === answer).length : (gapsRight ?? undefined)
  return { total, unit: '格', left, isDone: isChecked || (left === total && right !== undefined), right }
}

function GapsRow({ reading }: { reading: Reading }) {
  if (!reading.gaps?.length) return null
  return <ExerciseRow to={`${readingPath(reading.id)}/gaps`} Icon={TextCursorInput} name="段落填空" progress={gapsProgress(reading)} />
}

function gapsToolLabels({ total, left, isDone }: Progress) {
  if (isDone) return { short: '看結果', full: '看段落填空的結果' }
  if (left === total) return { short: '先填空', full: '先不看，做段落填空' }
  return { short: '接著填', full: left > 0 ? `接著做段落填空，還剩 ${left} 格` : '接著做段落填空' }
}

function GapsTool({ reading, className }: { reading: Reading; className: string }) {
  if (!reading.gaps?.length) return null
  const { short, full } = gapsToolLabels(gapsProgress({ ...reading, gapsRight: null }))
  return (
    <Link to={`${readingPath(reading.id)}/gaps`} className={className}>
      <TextCursorInput aria-hidden className="size-5" />
      <span aria-hidden className="sm:hidden">
        {short}
      </span>
      <span className="sr-only sm:not-sr-only">{full}</span>
    </Link>
  )
}

function ClozeRow({ reading: { id, own, paragraphs } }: { reading: Reading }) {
  const { data: words } = useReadingWords(String(id))
  const possible = useMemo(() => (words ? (drawCloze(paragraphs, words, [], fewestBlanksIn({ own }))?.blanks.length ?? 0) : 0), [own, paragraphs, words])
  if (possible === 0) return null
  const attempt = keptCloze(id)
  const total = attempt?.blanks.length ?? possible
  const progress = {
    total,
    unit: '格',
    left: attempt ? emptyPlaces(attempt.answers).length : total,
    isDone: attempt?.checked ?? false,
    right: attempt?.blanks.filter((blank, index) => attempt.answers[index] === blank).length,
  }
  return <ExerciseRow to={`${readingPath(id)}/cloze`} Icon={ListTodo} name="文意選填" progress={progress} />
}

function PreviousEpisode({ episode }: { episode: ReadingTitle }) {
  const { data: readings = [] } = useReadings()
  const before = episodeBefore(readings, episode)
  if (!before) return null
  return (
    <p>
      <Link to={`/readings/${before.id}`} className="inline-flex min-h-11 items-center underline underline-offset-4 outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">
        再看第 {episodeOf(before)} 集
      </Link>
    </p>
  )
}

function NextStory({ after }: { after: Reading }) {
  const isAfterEpisode = isEpisode(after)
  const { data: readings = [] } = useReadings()
  const { data: summary } = useSummary()
  if (!summary) return null
  const following = isAfterEpisode ? episodeAfter(readings, after) : undefined
  const next = following?.finished ? following : nextStory(storiesLike(after, suggestedStories(readings, summary)), passedStories())
  return (
    <>
      {isAfterEpisode && <AwaitedEpisode readings={readings} learnedThroughPage={summary.learnedThroughPage} className="mt-5" />}
      {next && (
        <div>
          <RowLink to={`/readings/${next.id}`} note={next.translation}>
            <span className="block text-muted-foreground">{isAfterEpisode && isEpisode(next) ? '下一集' : '再讀一篇'}</span>
            <span lang="en" className="text-lg font-bold">
              {next.title}
            </span>
          </RowLink>
        </div>
      )}
    </>
  )
}

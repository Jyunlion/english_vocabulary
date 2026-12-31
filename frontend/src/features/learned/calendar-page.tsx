import { useEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { Link, useLocation } from 'react-router'
import type { Figure } from '@/components/figures'
import { BarRow } from '@/components/bar-row'
import { NothingLearned } from '@/components/empty-state'
import { QueryState } from '@/components/query-state'
import { RevealButton } from '@/components/reveal-button'
import { RowLink } from '@/components/row-link'
import { Steady } from '@/components/steady'
import { Button } from '@/components/ui/button'
import { studyDay } from '@/lib/kept-today'
import { useLookup } from '@/lib/lookup'
import { keptSummary, useSummary } from '@/lib/summary'
import { cn } from '@/lib/utils'
import { BookFrame, CalendarFrame } from './calendar-frame'
import { fromCalendar, useReadings, type ReadingTitle } from '@/features/book/api'
import { finishedIn, readingSpeed, wordsIn } from '@/features/book/reading-record'
import { BookShare } from './book-share'
import { dayLabel, dayOfMoment } from './day-label'
import { momentOf } from './exam'
import { busyAmount, shadeOf, shades } from './day-shade'
import { daysWithStories } from './days-with-stories'
import { useExamResults } from './exam-api'
import { practiceLeft } from './kept-practice'
import { useHistory, useLearned, useRelatedTerms, type ForgottenWord, type History, type Learned, type StudiedDay } from './api'
import { useBeyondWords } from './beyond-words'
import { RecallRow } from './recall-summary'
import { FigureLine, recordFigure, RecordRow, recordRow } from './record-row'
import { useSyncedUses } from './synced-uses'
import { allStandings } from './use-results'
import { UseStandings } from './use-standings'
import { daysOf, monthOf, monthTitle, neighborMonth, weekdays } from './months'

const shownAtFirst = 12
const mostListed = 16
const storiesAtFirst = 5
const columns = 'lg:grid lg:grid-cols-2 lg:grid-rows-[auto_1fr] lg:items-start lg:gap-x-10 xl:gap-x-14'

export function CalendarPage() {
  const history = useHistory()
  const learned = useLearned()
  const readings = useReadings()
  const { data: summary = keptSummary() } = useSummary()
  const loading = [history, learned, readings, useExamResults(), useRelatedTerms(), useBeyondWords()]
  const hasLearned = summary?.learnedCount !== 0
  const opensRecall = (useLocation().state as { opensRecall?: boolean } | null)?.opensRecall
  const recall = useRef<HTMLDetailsElement>(null)
  const isLoaded = !loading.some(({ isPending }) => isPending)
  useEffect(() => {
    if (opensRecall && isLoaded) recall.current?.scrollIntoView({ block: 'nearest' })
  }, [opensRecall, isLoaded])
  return (
    <>
      <h1 className="mb-6 text-3xl font-bold lg:leading-12">學習紀錄</h1>
      <Steady until={loading} frame={hasLearned && <WholeFrame />}>
        <div className={cn(history.data?.days.length !== 0 && columns)}>
          {summary ? hasLearned && <BookShare summary={summary} /> : <BookFrame />}
          <QueryState query={history} frame={hasLearned && <CalendarFrame />}>
            {({ today, days: recorded }) => {
              const days = daysWithStories(recorded, readings.data)
              return days.length === 0 ? <NothingLearned hasWords={summary?.wordCount !== 0}>還沒有學習紀錄</NothingLearned> : <Calendar today={today} days={days} readings={readings.data ?? []} />
            }}
          </QueryState>
          {learned.isSuccess && (
            <div className="mt-6 border-t empty:hidden lg:mt-0">
              <RecallRow {...learned.data} startsOpen={opensRecall} ref={recall} />
              <ForgottenLately words={learned.data.forgottenLately} />
              <AffixesLately sections={learned.data.sectionsLately} />
              <ReadingTotal readings={readings.data ?? []} />
              <LastExam />
              <Standings />
            </div>
          )}
        </div>
      </Steady>
    </>
  )
}

function WholeFrame() {
  return (
    <div className={columns}>
      <BookFrame />
      <CalendarFrame />
    </div>
  )
}

function ReadingTotal({ readings }: { readings: ReadingTitle[] }) {
  const finished = readings.filter((reading) => reading.finished)
  if (finished.length === 0) return null
  const words = wordsIn(finished)
  const speed = readingSpeed(finished)
  const before = speed?.before !== undefined && speed.now >= speed.before ? speed.before : null
  return (
    <RecordRow name="readings" title="一共讀完的短文" figure={words > 0 ? `約 ${words.toLocaleString('en-US')} 字` : undefined}>
      <FigureLine name="篇數" figure={`${finished.length} 篇`} />
      {speed && before === null && <FigureLine name="每分鐘字數" figure={`約 ${speed.now} 字`} />}
      {speed && before !== null && (
        <div className="space-y-1">
          <BarRow name="每分鐘字數" value={speed.now} max={speed.now} figure={speed.now} />
          <div className="text-muted-foreground">
            <BarRow name="之前" value={before} max={speed.now} figure={before} />
          </div>
        </div>
      )}
    </RecordRow>
  )
}

function LastExam() {
  const { data: [last] = [] } = useExamResults()
  if (!last) return null
  const taken = dayOfMoment(momentOf(last), studyDay())
  return (
    <Link to="/exam" className={cn(recordRow, 'border-b')}>
      <span className="sr-only">
        小考成績，{taken}，{last.total} 題答對 {last.correct} 題
      </span>
      <span aria-hidden className="flex flex-1 flex-wrap gap-x-3">
        小考成績 <span className="text-muted-foreground">{taken}</span>
      </span>
      <span aria-hidden className={recordFigure}>
        {last.correct} / {last.total}
      </span>
      <ChevronRight aria-hidden className="size-5 shrink-0" />
    </Link>
  )
}

function Standings() {
  useSyncedUses()
  const { data: terms } = useRelatedTerms()
  const { data: beyond } = useBeyondWords()
  const kinds = allStandings(1).length
  const guessed = beyond?.guessed ?? 0
  const remembered = terms?.remembered ?? 0
  if (kinds + guessed + remembered === 0) return null
  const size = terms ? terms.size.derivatives + terms.size.synonyms : 0
  return (
    <RecordRow name="standings" title="各種練習的成績">
      <UseStandings />
      {remembered > 0 && <BarRow name="記得的衍生字、同義字" value={remembered} max={size} figure={`${remembered} / ${size}`} />}
      {guessed > 0 && <FigureLine name="猜對過的書外字" figure={`${guessed} 個`} />}
    </RecordRow>
  )
}

function mergedAffixes(sections: Learned['sectionsLately']) {
  const merged = new Map<string, Learned['sectionsLately'][number]>()
  for (const section of sections) {
    const same = merged.get(section.affix)
    merged.set(section.affix, same ? { ...same, count: same.count + section.count } : section)
  }
  return [...merged.values()]
}

function AffixesLately({ sections }: { sections: Learned['sectionsLately'] }) {
  if (sections.length === 0) return null
  const affixes = mergedAffixes(sections)
  return (
    <RecordRow name="affixes" title="最近 7 天學的字首字根" figure={`${affixes.length} 個`}>
      <ul className="flex flex-wrap gap-2">
        {affixes.map(({ id, affix, count }) => (
          <li key={id}>
            <Link to={`/book/${id}`} className="flex min-h-11 items-center gap-2 border px-3 outline-none hover:border-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50">
              <span lang="en" className="text-lg">
                {affix}
              </span>
              <span className="sr-only">新學 {count} 個</span>
              <span aria-hidden className="text-muted-foreground tabular-nums">
                {count}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </RecordRow>
  )
}

function ForgottenLately({ words }: { words: ForgottenWord[] }) {
  if (words.length === 0) return null
  const left = practiceLeft('week')
  return (
    <RecordRow name="forgotten" title="最近 7 天忘過的單字" figure={`${words.length} 個`}>
      <ForgottenList words={words} />
      <Button asChild variant="outline" className="h-12 text-base">
        <Link to="/practice/week">{left > 0 ? `接著練，還剩 ${left} 個` : `練習這 ${words.length} 個`}</Link>
      </Button>
    </RecordRow>
  )
}

function ForgottenList({ words }: { words: ForgottenWord[] }) {
  const lookUp = useLookup()
  const [showsAll, setShowsAll] = useState(words.length <= mostListed)
  return (
    <>
      <ul lang="en" className="flex flex-wrap gap-x-5">
        {(showsAll ? words : words.slice(0, shownAtFirst)).map(({ id, headword }) => (
          <li key={id}>
            <button type="button" className="min-h-11 text-lg underline decoration-1 underline-offset-4 outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50" onClick={() => lookUp?.(headword)}>
              {headword}
            </button>
          </li>
        ))}
      </ul>
      {!showsAll && <RevealButton onClick={() => setShowsAll(true)}>看其他 {words.length - shownAtFirst} 個</RevealButton>}
    </>
  )
}

function Calendar({ today, days, readings }: History & { readings: ReadingTitle[] }) {
  const [month, setMonth] = useState(monthOf(days[days.length - 1].date))
  const [chosen, setChosen] = useState<StudiedDay | null>(null)
  const [pointed, setPointed] = useState<StudiedDay | null>(null)
  const shown = pointed ?? chosen
  const busy = busyAmount(days)
  const studied = new Map(days.map((day) => [day.date, day]))
  const inMonth = days.filter(({ date }) => monthOf(date) === month)
  const { blanks, dates } = daysOf(month)
  const readInMonth = finishedIn(readings, month)
  const monthName = month === monthOf(today) ? '這個月' : `${Number(month.slice(5))} 月`
  const readThen = chosen ? finishedIn(readings, chosen.date) : []

  function show(next: string) {
    setMonth(next)
    setPointed(null)
    setChosen(null)
  }

  return (
    <section className="lg:col-start-2 lg:row-span-2 lg:row-start-1">
      <div className="flex items-center justify-between">
        <Button variant="ghost" size="icon" className="size-11" aria-label="上個月" disabled={month <= monthOf(days[0].date)} onClick={() => show(neighborMonth(month, -1))}>
          <ChevronLeft className="size-6" />
        </Button>
        <h2 aria-live="polite" className="text-xl font-bold whitespace-nowrap max-[22rem]:text-lg">
          {monthTitle(month)}
        </h2>
        <Button variant="ghost" size="icon" className="size-11" aria-label="下個月" disabled={month >= monthOf(today)} onClick={() => show(neighborMonth(month, 1))}>
          <ChevronRight className="size-6" />
        </Button>
      </div>
      <div aria-hidden className="mt-3 grid grid-cols-7 max-[22rem]:-mx-4 text-center text-muted-foreground">
        {weekdays.map((weekday) => (
          <span key={weekday}>{weekday}</span>
        ))}
      </div>
      <ol className="mt-2 grid grid-cols-7 gap-1 max-[22rem]:-mx-4 max-[22rem]:gap-0">
        {dates.map((date, index) => {
          const day = studied.get(date)
          const number = Number(date.slice(-2))
          return (
            <li key={date} style={index === 0 ? { gridColumnStart: blanks + 1 } : undefined}>
              {day ? (
                <button
                  type="button"
                  aria-pressed={chosen?.date === date}
                  aria-label={`${number} 日，${describe(day)}`}
                  className={cn(
                    'h-11 w-full font-bold tabular-nums outline-none hover:ring-2 hover:ring-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50',
                    date === today ? 'border-2 border-foreground' : 'max-[22rem]:border-2 max-[22rem]:border-background',
                    chosen?.date === date ? 'bg-primary text-primary-foreground' : shades[shadeOf(day, busy) - 1],
                  )}
                  onPointerEnter={({ pointerType }) => pointerType === 'mouse' && setPointed(day)}
                  onPointerLeave={() => setPointed(null)}
                  onClick={() => setChosen(chosen?.date === date ? null : day)}
                >
                  {number}
                </button>
              ) : (
                <span className={cn('flex h-11 items-center justify-center text-muted-foreground tabular-nums', date === today && 'border-2 border-foreground')}>
                  {number}
                </span>
              )}
            </li>
          )
        })}
      </ol>
      <div role="status" className="mt-5 min-h-16">
        <p aria-hidden className="flex flex-wrap justify-between gap-x-4 font-bold">
          {shown ? dayLabel(shown.date, today) : `${Number(month.slice(5))} 月`}
          {!shown && inMonth.length > 0 && <span>來了 {inMonth.length} 天</span>}
        </p>
        <p className="sr-only">{chosen ? `${dayLabel(chosen.date, today)}${describe(chosen)}。` : describeMonth(inMonth, readInMonth, monthName)}</p>
        <DayFigures figures={shown ? figuresOf(shown) : monthFigures(inMonth, readInMonth)} whenNone={shown ? '有來學習' : inMonth.length === 0 ? '沒有紀錄' : undefined} />
      </div>
      {readThen.length > 0 && (
        <StoriesThen key={chosen?.date} stories={readThen} />
      )}
    </section>
  )
}

function StoriesThen({ stories }: { stories: ReadingTitle[] }) {
  const [showsAll, setShowsAll] = useState(stories.length <= storiesAtFirst + 1)
  const list = useRef<HTMLUListElement>(null)

  function showAll() {
    flushSync(() => setShowsAll(true))
    list.current?.querySelectorAll('a')[storiesAtFirst]?.focus({ preventScroll: true })
  }

  return (
    <>
      <ul ref={list} aria-label="這天讀完的短文" className="border-t">
        {(showsAll ? stories : stories.slice(0, storiesAtFirst)).map(({ id, title, translation }) => (
          <li key={id}>
            <RowLink to={`/readings/${id}`} state={fromCalendar} note={translation}>
              <span lang="en" className="font-bold">
                {title}
              </span>
            </RowLink>
          </li>
        ))}
      </ul>
      {!showsAll && <RevealButton onClick={showAll}>看其他 {stories.length - storiesAtFirst} 篇</RevealButton>}
    </>
  )
}

function DayFigures({ figures, whenNone }: { figures: Figure[]; whenNone?: string }) {
  if (figures.length === 0) return whenNone && <p aria-hidden className="mt-2 text-muted-foreground">{whenNone}</p>
  return (
    <ul aria-hidden className="mt-2 flex flex-wrap gap-x-5 gap-y-1">
      {figures.map(({ name, count }) => (
        <li key={name} className="whitespace-nowrap text-muted-foreground">
          {name} <span className="font-bold text-foreground tabular-nums">{count.toLocaleString('en-US')}</span>
        </li>
      ))}
    </ul>
  )
}

function figuresOf({ learned, known = 0, reviewed, practiced = 0, read = 0 }: Omit<StudiedDay, 'date'>): Figure[] {
  return [
    { count: learned, name: '新單字' },
    { count: known, name: '早就會的' },
    { count: reviewed, name: '複習' },
    { count: practiced, name: '練習題' },
    { count: read, name: '短文' },
  ].filter(({ count }) => count > 0)
}

function totalOf(days: StudiedDay[], part: 'learned' | 'known' | 'reviewed') {
  return days.reduce((sum, day) => sum + (day[part] ?? 0), 0)
}

function monthFigures(days: StudiedDay[], read: ReadingTitle[]): Figure[] {
  return figuresOf({ learned: totalOf(days, 'learned'), known: totalOf(days, 'known'), reviewed: totalOf(days, 'reviewed'), read: read.length })
}

function describe({ learned, known = 0, reviewed, practiced = 0, read = 0 }: StudiedDay) {
  const parts = [
    learned > 0 && `學了 ${learned} 個新單字`,
    known > 0 && `挑出早就會的 ${known} 個`,
    reviewed > 0 && `複習 ${reviewed} 個`,
    practiced > 0 && `練習 ${practiced} 題`,
    read > 0 && `讀完 ${read} 篇短文`,
  ]
  return parts.filter(Boolean).join('，') || '有來學習'
}

function describeMonth(days: StudiedDay[], read: ReadingTitle[], name: string) {
  if (days.length === 0) return name === '這個月' ? '這個月還沒有紀錄。' : `${name}沒有紀錄。`
  const learned = totalOf(days, 'learned')
  const known = totalOf(days, 'known')
  const reviewed = totalOf(days, 'reviewed')
  const learnedText = learned > 0 ? `，學了 ${learned} 個新單字` : reviewed > 0 ? `，複習 ${reviewed} 個` : ''
  const readText = read.length > 0 ? `，讀完 ${read.length} 篇短文（約 ${wordsIn(read).toLocaleString()} 字）` : ''
  return `${name}來了 ${days.length} 天${learnedText}${readText}${known > 0 ? `，另外挑出早就會的 ${known} 個` : ''}。`
}

import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { Link } from 'react-router'
import { BackLink } from '@/components/back-link'
import { Figures, type Figure } from '@/components/figures'
import { EmptyState } from '@/components/empty-state'
import { QueryState } from '@/components/query-state'
import { Steady } from '@/components/steady'
import { Button } from '@/components/ui/button'
import { api } from '@/lib/api'
import { withCopy } from '@/lib/copies'
import { savedFirst } from '@/lib/outbox'
import { studyDay } from '@/lib/kept-today'
import { cn } from '@/lib/utils'
import { useReadings, type ReadingTitle } from '@/features/book/api'
import { finishedIn, readingSpeed, wordsIn } from '@/features/book/reading-record'
import { dayLabel } from './day-label'
import { useExamResults } from './exam-api'
import { practiceLeft } from './kept-practice'
import { forgottenLatelyTotal, practiceForgottenLately, useLearned, type Learned } from './api'
import { RecallShare } from './recall-summary'
import { UseStandings } from './use-standings'
import { daysOf, monthOf, monthTitle, neighborMonth } from './months'

type StudiedDay = { date: string; learned: number; known?: number; reviewed: number; practiced?: number; read?: number }
type History = { today: string; days: StudiedDay[] }

const weekdays = ['日', '一', '二', '三', '四', '五', '六']

export function CalendarPage() {
  const history = useQuery({
    queryKey: ['learned', 'history'],
    queryFn: () => withCopy<History>('/history', { load: () => savedFirst(() => api<History>('/history')) }),
    networkMode: 'always',
  })
  const learned = useLearned()
  const readings = useReadings()
  const loading = [history, learned, readings]
  return (
    <>
      <BackLink to="/" label="今天" />
      <h1 className="mb-6 text-3xl font-bold">學習紀錄</h1>
      <Steady until={loading}>
        <QueryState query={history}>{(data) => (data.days.length === 0 ? <EmptyState to="/study" action="開始學">還沒有學習紀錄</EmptyState> : <Calendar {...data} readings={readings.data ?? []} />)}</QueryState>
        {learned.isSuccess && (
          <>
            <div className="mt-10 empty:hidden">
              <RecallShare {...learned.data} />
              <ReadingTotal readings={readings.data ?? []} />
              <LastExam />
              <UseStandings />
            </div>
            <LastSevenDays learned={learned.data} />
          </>
        )}
      </Steady>
    </>
  )
}

function ReadingTotal({ readings }: { readings: ReadingTitle[] }) {
  const finished = readings.filter((reading) => reading.finished)
  if (finished.length === 0) return null
  const words = wordsIn(finished)
  const speed = readingSpeed(finished)
  const figures = [{ count: finished.length, name: '篇短文' }, { count: words, name: '字' }, ...(speed ? [{ count: speed.now, name: speed.before ? `字／分鐘（之前 ${speed.before}）` : '字／分鐘' }] : [])]
  const spoken = `讀完 ${finished.length} 篇短文，約 ${words.toLocaleString()} 字${speed ? `，每分鐘約 ${speed.now} 字` : ''}`
  return (
    <section className="mb-8">
      <h2 className="mb-3 font-bold">一共讀完</h2>
      <Figures isSmall spoken={spoken} figures={figures} />
    </section>
  )
}

function LastExam() {
  const { data: [last] = [] } = useExamResults()
  if (!last) return null
  return (
    <Link to="/exam" className="mb-8 flex min-h-14 items-center gap-3 border-y py-3 outline-none hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring/50">
      <span className="flex-1">
        <span className="block font-bold">小考成績</span>
        <span className="text-muted-foreground">{dayLabel(last.date, studyDay())}</span>
      </span>
      <span className="sr-only">
        {last.total} 題答對 {last.correct} 題
      </span>
      <span aria-hidden className="text-2xl font-bold tabular-nums">
        {last.correct}
        <span className="text-lg font-normal"> / {last.total}</span>
      </span>
      <ChevronRight aria-hidden className="size-5 shrink-0" />
    </Link>
  )
}

function LastSevenDays({ learned }: { learned: Learned }) {
  const { sectionsLately, forgottenLately } = learned
  if (sectionsLately.length + forgottenLately.length === 0) return null
  const left = practiceLeft('week')
  return (
    <section className="mt-10">
      <h2 className="text-2xl font-bold">最近 7 天</h2>
      {sectionsLately.length > 0 && (
        <>
          <h3 className="mt-5 text-lg font-bold">學了哪些字首字根</h3>
          <ul className="mt-2 border-t">
            {sectionsLately.map(({ id, affix, count }) => (
              <li key={id} className="border-b">
                <Link to={`/book/${id}`} className="flex min-h-12 items-center justify-between gap-4 outline-none hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring/50">
                  <span lang="en" className="text-lg">
                    {affix}
                  </span>
                  <span className="flex items-center gap-2 text-muted-foreground">
                    新學 {count} 個
                    <ChevronRight aria-hidden className="size-5 shrink-0" />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}
      {forgottenLately.length > 0 && (
        <>
          <h3 className="mt-7 flex items-baseline justify-between text-lg font-bold">
            忘過的單字 <span className="text-base font-normal text-muted-foreground">{forgottenLatelyTotal(learned)} 個</span>
          </h3>
          <ul lang="en" className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-lg">
            {forgottenLately.map(({ id, headword }) => (
              <li key={id}>{headword}</li>
            ))}
          </ul>
          <Button asChild variant="outline" className="mt-4 h-12 text-base">
            <Link to="/practice/week">{left > 0 ? `接著練，還剩 ${left} 個` : practiceForgottenLately(learned)}</Link>
          </Button>
        </>
      )}
    </section>
  )
}

function Calendar({ today, days, readings }: History & { readings: ReadingTitle[] }) {
  const [month, setMonth] = useState(monthOf(days[days.length - 1].date))
  const [chosen, setChosen] = useState<StudiedDay | null>(null)
  const [pointed, setPointed] = useState<StudiedDay | null>(null)
  const shown = pointed ?? chosen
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
    <section>
      <div className="flex items-center justify-between">
        <Button variant="ghost" size="icon" className="size-11" aria-label="上個月" disabled={month <= monthOf(days[0].date)} onClick={() => show(neighborMonth(month, -1))}>
          <ChevronLeft className="size-6" />
        </Button>
        <h2 aria-live="polite" className="text-xl font-bold">
          {monthTitle(month)}
        </h2>
        <Button variant="ghost" size="icon" className="size-11" aria-label="下個月" disabled={month >= monthOf(today)} onClick={() => show(neighborMonth(month, 1))}>
          <ChevronRight className="size-6" />
        </Button>
      </div>
      <div aria-hidden className="mt-3 grid grid-cols-7 text-center text-muted-foreground">
        {weekdays.map((weekday) => (
          <span key={weekday}>{weekday}</span>
        ))}
      </div>
      <ol className="mt-2 grid grid-cols-7 gap-1">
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
                    'h-11 w-full bg-foreground hover:opacity-85 font-bold text-background tabular-nums outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50',
                    chosen?.date === date && 'outline-3 outline-offset-2 outline-foreground',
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
      <div role="status" className="mt-6 bg-field px-5 py-4">
        <p aria-hidden className="mb-3 font-bold">
          {shown ? dayLabel(shown.date, today) : `${Number(month.slice(5))} 月`}
        </p>
        <Figures isSmall spoken={chosen ? `${dayLabel(chosen.date, today)}${describe(chosen)}。` : describeMonth(inMonth, readInMonth, monthName)} figures={shown ? figuresOf(shown) : monthFigures(inMonth, readInMonth)} />
        {inMonth.length === 0 && <p aria-hidden>沒有紀錄</p>}
      </div>
      {readThen.length > 0 && (
        <ul aria-label="這天讀完的短文" className="border-b">
          {readThen.map(({ id, title, translation }) => (
            <li key={id} className="border-t first:border-t-0">
              <Link to={`/readings/${id}`} className="block py-3 outline-none hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring/50">
                <span lang="en" className="mr-2 font-bold">
                  {title}
                </span>
                {translation}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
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
  if (days.length === 0) return []
  return [{ count: days.length, name: '學習日' }, ...figuresOf({ learned: totalOf(days, 'learned'), known: totalOf(days, 'known'), reviewed: totalOf(days, 'reviewed'), read: read.length })]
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

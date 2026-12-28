import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { Link } from 'react-router'
import { BackLink } from '@/components/back-link'
import { QueryState } from '@/components/query-state'
import { Steady } from '@/components/steady'
import { Button } from '@/components/ui/button'
import { api } from '@/lib/api'
import { withCopy } from '@/lib/copies'
import { savedFirst } from '@/lib/outbox'
import { studyDay } from '@/lib/kept-today'
import { cn } from '@/lib/utils'
import { useReadings, type ReadingTitle } from '@/features/book/api'
import { describeReadingSpeed, finishedIn, wordsIn } from '@/features/book/reading-record'
import { dayLabel } from './day-label'
import { useExamResults } from './exam-api'
import { practiceLeft } from './kept-practice'
import { describeForgottenLately, useLearned, type Learned } from './api'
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
        <QueryState query={history}>{(data) => (data.days.length === 0 ? <p>還沒有學習紀錄。</p> : <Calendar {...data} readings={readings.data ?? []} />)}</QueryState>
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
  return (
    <div className="mb-8">
      <p>
        到現在讀完 {finished.length} 篇短文，大約 {wordsIn(finished).toLocaleString()} 字。
      </p>
      <p>{describeReadingSpeed(finished)}</p>
    </div>
  )
}

function LastExam() {
  const { data: [last] = [] } = useExamResults()
  if (!last) return null
  return (
    <p className="mb-8">
      最近一次小考：{dayLabel(last.date, studyDay())}，{last.total} 題答對 {last.correct} 題。
      <Link to="/exam" className="inline-flex min-h-11 items-center font-bold underline underline-offset-4">
        看之前的成績
      </Link>
    </p>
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
                  <span className="text-muted-foreground">新學 {count} 個</span>
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}
      {forgottenLately.length > 0 && (
        <>
          <h3 className="mt-7 text-lg font-bold">忘過的單字</h3>
          <p className="mt-1 text-muted-foreground">{describeForgottenLately(learned)}</p>
          <ul lang="en" className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-lg">
            {forgottenLately.map(({ id, headword }) => (
              <li key={id}>{headword}</li>
            ))}
          </ul>
          <Button asChild variant="outline" className="mt-4 h-12 text-base">
            <Link to="/practice/week">{left > 0 ? `接著練，還剩 ${left} 個` : `練習這 ${forgottenLately.length} 個`}</Link>
          </Button>
        </>
      )}
    </section>
  )
}

function Calendar({ today, days, readings }: History & { readings: ReadingTitle[] }) {
  const [month, setMonth] = useState(monthOf(days[days.length - 1].date))
  const [chosen, setChosen] = useState<StudiedDay | null>(null)
  const studied = new Map(days.map((day) => [day.date, day]))
  const inMonth = days.filter(({ date }) => monthOf(date) === month)
  const { blanks, dates } = daysOf(month)
  const readThen = chosen ? finishedIn(readings, chosen.date) : []

  function show(next: string) {
    setMonth(next)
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
                    'h-11 w-full bg-foreground font-bold text-background tabular-nums outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50',
                    chosen?.date === date && 'underline decoration-2 underline-offset-4',
                  )}
                  onClick={() => setChosen(day)}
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
      <p role="status" className="mt-6 bg-field px-5 py-4 text-lg">
        {chosen ? `${dayLabel(chosen.date, today)}${describe(chosen)}。` : describeMonth(inMonth, finishedIn(readings, month), month === monthOf(today) ? '這個月' : `${Number(month.slice(5))} 月`)}
      </p>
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
  const learned = days.reduce((sum, day) => sum + day.learned, 0)
  const known = days.reduce((sum, day) => sum + (day.known ?? 0), 0)
  const reviewed = days.reduce((sum, day) => sum + day.reviewed, 0)
  const learnedText = learned > 0 ? `，學了 ${learned} 個新單字` : reviewed > 0 ? `，複習 ${reviewed} 個` : ''
  const readText = read.length > 0 ? `，讀完 ${read.length} 篇短文（約 ${wordsIn(read).toLocaleString()} 字）` : ''
  return `${name}來了 ${days.length} 天${learnedText}${readText}${known > 0 ? `，另外挑出早就會的 ${known} 個` : ''}。點有顏色的日期看那一天。`
}

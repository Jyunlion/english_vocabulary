import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ChevronRight } from 'lucide-react'
import { Link, useNavigate } from 'react-router'
import { AutoPlayToggle } from '@/components/auto-play-toggle'
import { ExtraWordsButton } from '@/components/extra-words-button'
import { QueryState } from '@/components/query-state'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { fromToday, useReadings } from '@/features/book/api'
import { dayLabel } from '@/features/learned/day-label'
import { practiceLeft, readingPath, unfinishedPractices } from '@/features/learned/kept-practice'
import { fetchSession, keptSession } from '@/features/study/kept-session'
import { stepsLeft, type Session } from '@/features/study/session'
import { useKeptTomorrow } from '@/features/study/use-kept-tomorrow'
import { api, isUnreachable } from '@/lib/api'
import { useOutbox } from '@/lib/outbox'
import { minutesFor } from '@/lib/pace'
import { cameBackAfterBreak, canLearnMore, describeBacklog, describeJourney, finishAtRecentPace, finishEstimate, hasFinishedBook, inRound, isExtra, isSlowedByReviews, keptSummary, stepsInRound, useSummary, type Summary } from '@/lib/summary'
import { useReconnect } from '@/lib/use-reconnect'
import { cn } from '@/lib/utils'
import { DailyReminder } from './daily-reminder'
import { HomeScreenHint, HomeScreenSteps } from './home-screen-hint'

const newPerDayChoices = [0, 5, 10, 15, 20, 30]
const reviewsPerRoundChoices = [20, 30, 40, 50]
const mostReviewsPerRound = Math.max(...reviewsPerRoundChoices)
const listNames: Record<string, string> = { forgotten: '常忘記的', lookalikes: '容易搞混的', recent: '最近學的', week: '最近 7 天忘過的' }
const weekdays = ['日', '一', '二', '三', '四', '五', '六']

export function TodayPage({ onSignedOut }: { onSignedOut: () => void }) {
  const summary = useSummary()
  const { waiting, stuck } = useOutbox()
  const hasRound = summary.isSuccess && inRound(summary.data) > 0
  useQuery({ queryKey: ['next-round', summary.dataUpdatedAt], queryFn: fetchSession, enabled: hasRound, retry: false, gcTime: 0 })
  useKeptTomorrow(summary)

  const isOffline = stuck || summary.fetchStatus === 'paused' || isUnreachable(summary.failureReason)
  const session = isOffline ? keptSession() : null
  useReconnect(isOffline, () => void summary.refetch())
  if (session) return <OfflineRound session={session} waiting={waiting} />
  if (summary.isPending || (summary.isError && isUnreachable(summary.error))) {
    const last = lastKnown()
    if (last.round) return <WaitingRound session={last.round} />
    if (last.summary) {
      return (
        <>
          {isOffline && <p role="status" className="mb-5">現在連不上，先顯示上次連線時的內容。</p>}
          <Today summary={last.summary} onSignedOut={onSignedOut} />
        </>
      )
    }
  }
  return <QueryState query={summary}>{(data) => <Today summary={data} onSignedOut={onSignedOut} />}</QueryState>
}

function lastKnown() {
  const session = keptSession()
  const summary = keptSummary()
  if (session && session.pending.length > 0) return { round: session }
  return { summary: summary && (!session || inRound(summary) === 0) ? summary : null }
}

function WaitingRound({ session }: { session: Session }) {
  const isNew = ({ mode }: Session['pending'][number]) => mode === 'learn'
  const newWords = session.pending.filter(isNew).length
  const reviews = session.pending.length - newWords
  const parts = [reviews > 0 && `複習 ${reviews} 個`, newWords > 0 && `學 ${newWords} 個新單字`]
  const steps = stepsLeft(session)
  return (
    <section className="bg-field px-5 py-8 sm:px-8 sm:py-10">
      <h1 className="text-3xl leading-snug font-bold sm:text-4xl">{parts.filter(Boolean).join('，')}</h1>
      <p className="mt-3 text-lg">共 {steps} 步，大約 {minutesFor(steps)} 分鐘，隨時可以離開，下次接著學。</p>
      <Button asChild className="mt-7 h-14 w-full text-lg sm:w-56">
        <Link to="/study">{session.learned + session.recalled > 0 ? '繼續' : '開始'}</Link>
      </Button>
    </section>
  )
}

function OfflineRound({ session, waiting }: { session: Session; waiting: number }) {
  if (session.pending.length === 0) {
    return (
      <section className="bg-field px-5 py-8 sm:px-8 sm:py-10">
        <h1 className="text-3xl leading-snug font-bold sm:text-4xl">這一輪做完了</h1>
        <p className="mt-3 text-lg">
          {waiting > 0 ? `現在連不上，${waiting} 筆紀錄先存在這台裝置，連上後會自動儲存。` : '現在連不上，紀錄都存好了。'}
        </p>
        <p className="mt-3">連上後這一頁會自動更新。</p>
      </section>
    )
  }
  return (
    <section className="bg-field px-5 py-8 sm:px-8 sm:py-10">
      <h1 className="text-3xl leading-snug font-bold sm:text-4xl">現在連不上，還是可以學</h1>
      <p className="mt-3 text-lg">這一輪還剩 {stepsLeft(session)} 步，大約 {minutesFor(stepsLeft(session))} 分鐘。紀錄先存在這台裝置，連上後會自動儲存。</p>
      <Button asChild className="mt-7 h-14 w-full text-lg sm:w-56">
        <Link to="/study">接著學</Link>
      </Button>
    </section>
  )
}

function Today({ summary, onSignedOut }: { summary: Summary; onSignedOut: () => void }) {
  if (summary.wordCount === 0) {
    return (
      <section className="bg-field px-5 py-8 sm:px-8">
        <h1 className="text-3xl font-bold">還沒有單字</h1>
        <p className="mt-3">先把單字檔和音檔傳上來，就可以開始學。</p>
        <Button asChild className="mt-7 h-14 w-full text-lg sm:w-56">
          <Link to="/import">匯入內容</Link>
        </Button>
      </section>
    )
  }
  return (
    <div className="space-y-10">
      <Assignment summary={summary} />
      <NextReading summary={summary} />
      <Attendance summary={summary} />
      <BookProgress summary={summary} />
      {summary.learnedCount > 0 && <HomeScreenHint />}
      {summary.backupOverdue && <BackupReminder />}
      <Preferences onSignedOut={onSignedOut} />
    </div>
  )
}

function Assignment({ summary }: { summary: Summary }) {
  const navigate = useNavigate()
  const total = inRound(summary)
  const started = summary.introducedToday + summary.reviewedToday > 0
  if (total === 0) {
    return (
      <section className="bg-field px-5 py-8 sm:px-8 sm:py-10">
        <h1 className="text-3xl font-bold sm:text-4xl">{started ? '今天的份做完了' : '今天沒有要學的'}</h1>
        <p className="mt-3 text-lg">
          {summary.dueTomorrow > 0 ? `明天要複習 ${summary.dueTomorrow} 個單字。` : '明天沒有要複習的單字。'}
        </p>
        {canLearnMore(summary) && (
          <div className="mt-7">
            <ExtraWordsButton summary={summary} onAdded={() => void navigate('/study')} />
          </div>
        )}
        <ForgottenPractice summary={summary} />
      </section>
    )
  }
  if (summary.roundFinished) {
    return (
      <section className="bg-field px-5 py-8 sm:px-8 sm:py-10">
        <h1 className="text-3xl leading-snug font-bold sm:text-4xl">今天的一輪做完了</h1>
        <p className="mt-3 text-lg">{describeBacklog(summary)}</p>
        <Button asChild variant="outline" className="mt-7 h-14 w-full text-lg sm:w-56">
          <Link to="/study">再複習 {summary.reviewsInRound} 個</Link>
        </Button>
        {canLearnMore(summary) && (
          <div className="mt-3">
            <ExtraWordsButton summary={summary} onAdded={() => void navigate('/study')} />
          </div>
        )}
        <ForgottenPractice summary={summary} />
      </section>
    )
  }
  if (isExtra(summary)) {
    return (
      <section className="bg-field px-5 py-8 sm:px-8 sm:py-10">
        <h1 className="text-3xl leading-snug font-bold sm:text-4xl">今天的份做完了</h1>
        <p className="mt-3 text-lg">你加了 {summary.newInRound} 個新單字，想學再學，不學也沒關係。</p>
        <Button asChild variant="outline" className="mt-7 h-14 w-full text-lg sm:w-56">
          <Link to="/study">學這 {summary.newInRound} 個</Link>
        </Button>
      </section>
    )
  }
  const parts = [
    summary.reviewsInRound > 0 && `複習 ${summary.reviewsInRound} 個`,
    summary.newInRound > 0 && `學 ${summary.newInRound} 個新單字`,
    summary.toRecall > 0 && `回想看過的 ${summary.toRecall} 個`,
  ]
  return (
    <section className="bg-field px-5 py-8 sm:px-8 sm:py-10">
      <h1 className="text-3xl leading-snug font-bold sm:text-4xl">{parts.filter(Boolean).join('，')}</h1>
      <p className="mt-3 text-lg">共 {stepsInRound(summary)} 步，大約 {minutesFor(stepsInRound(summary))} 分鐘，隨時可以離開，下次接著學。</p>
      {summary.reviewsDue > summary.reviewsInRound && (
        <p className="mt-3">
          {summary.reviewsInRound > 0
            ? `總共累積了 ${summary.reviewsDue} 個，一輪先做 ${summary.reviewsInRound} 個。`
            : `另外累積的 ${summary.reviewsDue} 個複習，留到下一輪再做。`}
          {summary.newWordsPaused && '今天先不學新單字。'}
        </p>
      )}
      {cameBackAfterBreak(summary) && <p className="mt-3">沒來那幾天的複習排在一起，所以比較多；做完就會慢慢回到平常的量。</p>}
      {summary.newInRound > 0 && summary.newGoal < summary.newPerDay && (
        <p className="mt-3">累積的複習比較多，今天的新單字從 {summary.newPerDay} 個減為 {summary.newGoal} 個。</p>
      )}
      {summary.reviewedToday > 0 && <p className="mt-3">今天已經回想 {summary.reviewedToday} 個。</p>}
      {summary.newInRound > 0 && <p className="mt-3">新單字先看一遍，最後再回想一遍。</p>}
      <Button asChild className="mt-7 h-14 w-full text-lg sm:w-56">
        <Link to="/study">{started ? '繼續' : '開始'}</Link>
      </Button>
    </section>
  )
}

function ForgottenPractice({ summary }: { summary: Summary }) {
  if (summary.forgottenCount === 0 || practiceLeft('forgotten') > 0) return null
  return (
    <p className="mt-5">
      還有力氣的話，
      <Link to="/practice/forgotten" className="inline-flex min-h-11 items-center font-bold underline underline-offset-4 outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">
        練一練常忘記的 {summary.forgottenCount} 個
      </Link>
    </p>
  )
}

function NextReading({ summary }: { summary: Summary }) {
  const { data: readings } = useReadings()
  const next = readings?.find((reading) => reading.extra && !reading.finished && reading.page <= summary.learnedThroughPage)
  const pasteLink = (
    <Button asChild variant="ghost" className="-ml-4 h-11 text-base text-muted-foreground">
      <Link to="/articles/new">貼上自己找的英文文章</Link>
    </Button>
  )
  const unfinished = unfinishedPractices().flatMap(({ chosen, left, title }) => {
    const reading = readings?.find(({ id }) => readingPath(id) === chosen)
    if (reading) return { path: `${chosen}/practice`, title: reading.title, lang: 'en', left }
    if (title) return { path: `${chosen}/practice`, title, lang: 'en', left }
    if (chosen.startsWith(readingPath(''))) return []
    return { path: `/practice/${chosen}`, title: listNames[chosen] ?? `${dayLabel(chosen, summary.date)}學的`, lang: undefined, left }
  })
  const practices = unfinished.length > 0 && (
    <section>
      <h2 className="text-xl font-bold">練習還沒做完</h2>
      <ul className="mt-3 border-t">
        {unfinished.map(({ path, title, lang, left }) => (
          <li key={path} className="border-b">
            <Link to={path} className="flex min-h-11 items-center gap-3 py-4 outline-none hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring/50">
              <span className="flex-1">
                <span lang={lang} className="block text-lg font-bold">
                  {title}
                </span>
                接著練習，還剩 {left} 個
              </span>
              <ChevronRight aria-hidden className="size-5 shrink-0" />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
  if (!next) {
    return (
      <div className="space-y-2">
        {practices}
        {pasteLink}
      </div>
    )
  }
  return (
    <div className="space-y-10">
      {practices}
      <section>
        <h2 className="text-xl font-bold">用學過的單字讀一篇短文</h2>
        <Link
          to={`/readings/${next.id}`}
          state={fromToday}
          className="mt-3 flex min-h-11 items-center gap-3 border-y py-4 outline-none hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring/50"
        >
          <span className="flex-1">
            <span lang="en" className="block text-lg font-bold">
              {next.title}
            </span>
            {next.translation}
          </span>
          <ChevronRight aria-hidden className="size-5 shrink-0" />
        </Link>
        <div className="mt-2">{pasteLink}</div>
      </section>
    </div>
  )
}

function Attendance({ summary }: { summary: Summary }) {
  const activeCount = summary.days.filter((day) => day.active).length
  return (
    <section>
      <h2 className="text-xl font-bold">{summary.streak > 0 ? `連續 ${summary.streak} 天` : '最近兩週'}</h2>
      <p className="sr-only">最近兩週有 {activeCount} 天來學習</p>
      <ol aria-hidden className="mt-3 grid grid-cols-14 gap-1 sm:gap-1.5">
        {summary.days.map((day, index) => (
          <li key={day.date} title={day.date} className="text-center text-sm text-muted-foreground">
            <span
              className={cn(
                'mb-1 block h-9 border-2',
                day.active ? 'border-foreground bg-foreground' : 'border-border',
                index === summary.days.length - 1 && !day.active && 'border-foreground',
              )}
            />
            {weekdays[new Date(`${day.date}T00:00:00Z`).getUTCDay()]}
          </li>
        ))}
      </ol>
      {summary.activeDayCount > 0 && (
        <Button asChild variant="ghost" className="mt-1 -ml-4 h-11 text-base text-muted-foreground">
          <Link to="/calendar">看每個月的紀錄</Link>
        </Button>
      )}
    </section>
  )
}

function BookProgress({ summary }: { summary: Summary }) {
  const finish = finishEstimate(summary)
  const recent = finishAtRecentPace(summary)
  if (hasFinishedBook(summary)) {
    return (
      <section className="bg-field px-5 py-8 sm:px-8">
        <h2 className="text-3xl font-bold">整本書學完了</h2>
        <p className="mt-3 text-lg">{describeJourney(summary)}</p>
        <p className="mt-3">接下來照每天的複習做，就能一直記得。</p>
        <Button asChild variant="outline" className="mt-7 h-12 text-base">
          <Link to="/learned">看記得多少</Link>
        </Button>
        <RoundSize summary={summary} />
      </section>
    )
  }
  return (
    <section>
      <h2 className="text-xl font-bold">
        學過 {summary.learnedCount} 個，已匯入 {summary.wordCount} 個
      </h2>
      <progress className="book-progress mt-3" aria-label="全書進度" max={summary.wordCount} value={summary.learnedCount} />
      {summary.newPerDay === 0 && summary.notIntroduced > 0 && <p className="mt-3">每天新單字是 0 個，現在只複習，不學新的。</p>}
      {finish && (
        <p className="mt-3">
          {recent && `最近 ${summary.latelyDays} 天來了 ${summary.activeLately} 天，照這樣${recent}。`}
          每天都做完一輪的話，{finish}。{isSlowedByReviews(summary) && `複習累積時新單字會先變少${summary.reviewsPerRound < mostReviewsPerRound ? '；想早點學完，可以把每輪複習調多' : ''}。`}
        </p>
      )}
      <RoundSize summary={summary} />
      {summary.notIntroduced < summary.wordCount && (
        <Button asChild variant="outline" className="mt-4 h-12 text-base">
          <Link to="/learned">看學過的單字</Link>
        </Button>
      )}
    </section>
  )
}

function BackupReminder() {
  return (
    <section>
      <h2 className="text-xl font-bold">一個月沒有備份了</h2>
      <p className="mt-3">下載一份學習進度，萬一網站的資料不見，還能還原。</p>
      <Button asChild variant="outline" className="mt-4 h-12 text-base">
        <Link to="/import">去備份</Link>
      </Button>
    </section>
  )
}

type CountSelectProps = { id: string; label: string; value: number; choices: number[]; onChange: (count: number) => void }

function CountSelect({ id, label, value, choices, onChange }: CountSelectProps) {
  const options = [...new Set([...choices, value])].sort((a, b) => a - b)
  return (
    <div className="flex items-center gap-3">
      <Label htmlFor={id} className="text-base font-normal">
        {label}
      </Label>
      <select
        id={id}
        className="h-11 border bg-background px-3 outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
      >
        {options.map((count) => (
          <option key={count} value={count}>
            {count} 個
          </option>
        ))}
      </select>
    </div>
  )
}

function RoundSize({ summary }: { summary: Summary }) {
  const queryClient = useQueryClient()
  const save = useMutation({
    mutationFn: (setting: { newPerDay: number } | { reviewsPerRound: number }) => api('/settings', 'PUT', setting),
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['summary'] }),
  })
  const { newPerDay, reviewsPerRound } = { ...summary, ...(save.isPending ? save.variables : {}) }
  const newWords = Math.min(newPerDay, summary.notIntroduced)
  return (
    <div className="mt-5">
      <div className="flex flex-wrap gap-x-8 gap-y-3">
        {summary.notIntroduced > 0 && (
          <CountSelect id="new-per-day" label="每天新單字" value={newPerDay} choices={newPerDayChoices} onChange={(count) => save.mutate({ newPerDay: count })} />
        )}
        <CountSelect id="reviews-per-round" label="每輪複習" value={reviewsPerRound} choices={reviewsPerRoundChoices} onChange={(count) => save.mutate({ reviewsPerRound: count })} />
      </div>
      <p className="mt-3 text-muted-foreground">做滿一輪大約 {minutesFor(reviewsPerRound + newWords * 2)} 分鐘。</p>
      {save.error && (
        <p role="alert" className="mt-3 text-destructive">
          {save.error.message}
        </p>
      )}
    </div>
  )
}

function Preferences({ onSignedOut }: { onSignedOut: () => void }) {
  const signOut = useMutation({ mutationFn: () => api('/session', 'DELETE'), onSuccess: onSignedOut })
  const [askingOthers, setAskingOthers] = useState(false)
  const signOutOthers = useMutation({ mutationFn: () => api('/sessions/others', 'DELETE'), onSettled: () => setAskingOthers(false) })
  const error = signOut.error ?? signOutOthers.error
  return (
    <section className="border-t pt-6">
      <div className="mb-4">
        <AutoPlayToggle />
      </div>
      <DailyReminder />
      <HomeScreenSteps />
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="-ml-4 flex flex-wrap sm:ml-0">
          <Button asChild variant="ghost" className="h-11 text-base">
            <Link to="/import">匯入與備份</Link>
          </Button>
          <Button variant="ghost" className="h-11 text-base" disabled={signOut.isPending} onClick={() => signOut.mutate()}>
            登出
          </Button>
          <Button variant="ghost" className="h-11 text-base" aria-expanded={askingOthers} onClick={() => setAskingOthers(true)}>
            登出其他裝置
          </Button>
        </div>
      </div>
      {askingOthers && (
        <div className="mt-3">
          <p>其他手機和電腦要重新輸入密碼才能用。這台不受影響。</p>
          <div className="mt-3 flex flex-wrap gap-3">
            <Button className="h-12 text-base" disabled={signOutOthers.isPending} onClick={() => signOutOthers.mutate()}>
              確定登出其他裝置
            </Button>
            <Button variant="outline" className="h-12 text-base" disabled={signOutOthers.isPending} onClick={() => setAskingOthers(false)}>
              取消
            </Button>
          </div>
        </div>
      )}
      {signOutOthers.isSuccess && !askingOthers && (
        <p role="status" className="mt-3">
          其他裝置都已登出。
        </p>
      )}
      {error && (
        <p role="alert" className="mt-3 text-destructive">
          {error.message}
        </p>
      )}
    </section>
  )
}

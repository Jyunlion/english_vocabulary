import { useQuery } from '@tanstack/react-query'
import { ChevronRight, CloudOff, Download, ListChecks, ShieldCheck } from 'lucide-react'
import { Link } from 'react-router'
import { TextSizeSelect } from '@/components/text-size-select'
import { IconLine } from '@/components/icon-line'
import { QueryState } from '@/components/query-state'
import { Steady } from '@/components/steady'
import { Button } from '@/components/ui/button'
import { useReadings } from '@/features/book/api'
import { useOfflineCopy } from '@/features/book/offline-copy'
import { fetchSession, keptSession } from '@/features/study/kept-session'
import { useKeptTomorrow } from '@/features/study/use-kept-tomorrow'
import { isUnreachable } from '@/lib/api'
import { useOutdatedContent } from '@/lib/content-revision'
import { useDeviceBackup, useLastingStorage } from '@/lib/device-backup'
import { studyDay } from '@/lib/kept-today'
import { useOutbox } from '@/lib/outbox'
import { finishedToday, inRound, isDoneForToday, keptSummary, useSummary, type Summary } from '@/lib/summary'
import { useReconnect } from '@/lib/use-reconnect'
import { Assignment } from './assignment'
import { Attendance } from './attendance'
import { BookProgress } from './book-progress'
import { ContentUpdate, UnfinishedImport } from './content-update'
import { HomeScreenHint } from './home-screen-hint'
import { NextReading } from './next-reading'
import { useOffersLoading } from './practice-offers'
import { Preferences } from './preferences'
import { SiteUpdate } from './site-update'
import { WaitingRound, OfflineRound } from './waiting-round'

export function TodayPage({ onSignedOut }: { onSignedOut: () => void }) {
  const summary = useSummary()
  const { stuck } = useOutbox()
  const hasRound = summary.isSuccess && inRound(summary.data) > 0
  useQuery({ queryKey: ['next-round', summary.dataUpdatedAt], queryFn: fetchSession, enabled: hasRound, retry: false, gcTime: 0 })
  useKeptTomorrow(summary)
  useOfflineCopy(summary.isSuccess && summary.data.wordCount > 0)
  useLastingStorage(summary.isSuccess && summary.data.learnedCount > 0)
  useDeviceBackup(summary.isSuccess && summary.data.learnedCount > 0)

  const isOffline = stuck || summary.fetchStatus === 'paused' || isUnreachable(summary.failureReason)
  const session = isOffline ? keptSession() : null
  useReconnect(isOffline, () => void summary.refetch())
  if (session) return <OfflineRound session={session} isExtra={isExtraRound(isToday(summary.data) ? summary.data : keptSummary())} />
  const last = summary.isPending || (summary.isError && isUnreachable(summary.error)) ? lastKnown() : null
  if (last?.round) return <WaitingRound session={last.round} />
  const shown = last ? last.summary : summary.isError ? null : summary.data
  return (
    <>
      {last && shown && isOffline && (
        <div role="status" className="mb-5">
          <IconLine Icon={CloudOff}>現在連不上網站，先顯示上次連線時的內容。</IconLine>
        </div>
      )}
      {shown ? <Today summary={shown} onSignedOut={onSignedOut} /> : <QueryState query={summary}>{() => null}</QueryState>}
      {summary.isError && !(last && shown) && (
        <IconLine Icon={ShieldCheck} className="mt-4 text-muted-foreground">
          學過的紀錄都還在
        </IconLine>
      )}
    </>
  )
}

function lastKnown() {
  const session = keptSession()
  const summary = keptSummary()
  if (session && session.pending.length > 0 && !isExtraRound(summary)) return { round: session }
  return { summary: summary && (!session || isExtraRound(summary) || inRound(summary) === 0) ? summary : null }
}

function isToday(summary?: Summary): summary is Summary {
  return summary?.date === studyDay()
}

function isExtraRound(summary: Summary | null) {
  return summary !== null && isDoneForToday(summary)
}

function Today({ summary, onSignedOut }: { summary: Summary; onSignedOut: () => void }) {
  const { lastImport, isUnfinished, isOutdated, dismiss } = useOutdatedContent()
  const loading = [useReadings(), lastImport, useOffersLoading()]
  if (summary.wordCount === 0) {
    return (
      <section className="bg-field px-5 py-8 sm:px-8">
        <h1 className="text-3xl font-bold">還沒有單字</h1>
        <Button asChild className="mt-7 h-14 w-full text-lg sm:w-56">
          <Link to="/import">匯入單字檔和音檔</Link>
        </Button>
      </section>
    )
  }
  const isFinishDay = finishedToday(summary)
  return (
    <div className="space-y-10">
      {isFinishDay && <BookProgress summary={summary} />}
      <Assignment summary={summary} />
      {summary.learnedCount === 0 && (
        <Link to="/book/known" className="flex min-h-14 items-center gap-3 border-y outline-none hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring/50">
          <ListChecks aria-hidden className="size-5 shrink-0" />
          <span className="flex-1">挑出早就會的單字，不用再學</span>
          <ChevronRight aria-hidden className="size-5 shrink-0" />
        </Link>
      )}
      {summary.learnedCount === 0 && <TextSizeSelect />}
      <SiteUpdate summary={summary} />
      <Steady until={loading} className="space-y-10">
        <NextReading summary={summary} />
        {isUnfinished ? <UnfinishedImport /> : isOutdated && <ContentUpdate onDismiss={dismiss} />}
        <Attendance summary={summary} />
        {!isFinishDay && <BookProgress summary={summary} />}
        {summary.learnedCount > 0 && <HomeScreenHint />}
        {summary.backupOverdue && <BackupReminder />}
        <Preferences onSignedOut={onSignedOut} />
      </Steady>
    </div>
  )
}

function BackupReminder() {
  return (
    <section>
      <h2 className="text-xl font-bold">自己留一份學習進度</h2>
      <Button asChild variant="outline" className="mt-4 h-12 text-base">
        <Link to="/import">
          <Download aria-hidden />
          去備份
        </Link>
      </Button>
    </section>
  )
}

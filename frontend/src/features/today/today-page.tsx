import { useDeferredValue } from 'react'
import { useQuery } from '@tanstack/react-query'
import { CloudOff, Headphones, ListChecks, ShieldCheck } from 'lucide-react'
import { Link } from 'react-router'
import { TextSizeSelect } from '@/components/text-size-select'
import { IconLine } from '@/components/icon-line'
import { QueryState } from '@/components/query-state'
import { stateButton } from '@/components/state-field'
import { Steady } from '@/components/steady'
import { RowLink } from '@/components/row-link'
import { Button } from '@/components/ui/button'
import { fromToday, useReadings } from '@/features/book/api'
import { useOfflineCopy } from '@/features/book/offline-copy'
import { listeningPath } from '@/features/learned/kept-practice'
import { fetchSession, keptSession } from '@/features/study/kept-session'
import { useKeptTomorrow } from '@/features/study/use-kept-tomorrow'
import { isUnreachable } from '@/lib/api'
import { useOutdatedContent } from '@/lib/content-revision'
import { useDeviceBackup, useLastingStorage } from '@/lib/device-backup'
import { useIsHomeScreenHinted } from '@/lib/home-screen'
import { studyDay } from '@/lib/kept-today'
import { useOutbox } from '@/lib/outbox'
import { finishedToday, hasFinishedBook, inRound, isDoneForToday, keptSummary, useSummary, type Summary } from '@/lib/summary'
import { useReconnect } from '@/lib/use-reconnect'
import { fieldAtTop } from '@/lib/screen-top'
import { cn } from '@/lib/utils'
import { Assignment } from './assignment'
import { Attendance } from './attendance'
import { BookProgress, FinishedBook } from './book-progress'
import { ContentUpdate, UnfinishedImport } from './content-update'
import { heroClass } from './hero-class'
import { HomeScreenHint } from './home-screen-hint'
import { MoreToDo } from './more-to-do'
import { NextReading } from './next-reading'
import { useOffersLoading } from './practice-offers'
import { Preferences } from './preferences'
import { SiteUpdate } from './site-update'
import { TileLink, Tiles } from './tiles'
import type { RoundNow } from './round-hero'
import { roundIn } from './round-in'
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
  const kept = keptSummary()
  if (last?.round && !kept) return <WaitingRound session={last.round} />
  const shown = last?.round ? kept : last ? last.summary : summary.isError ? null : summary.data
  const round = shown ? (last?.round ? roundIn(last.round, shown) : roundSince(shown, summary)) : undefined
  return (
    <>
      {last && shown && isOffline && (
        <div role="status" className="mb-10 sm:mb-5">
          <IconLine Icon={CloudOff}>現在連不上網站，先顯示上次連線時的內容。</IconLine>
        </div>
      )}
      {!shown && <h1 className="sr-only">今天</h1>}
      {shown ? <Today summary={shown} round={round} isOpening={last !== null} onSignedOut={onSignedOut} /> : <QueryState query={summary} fieldClass={cn(heroClass, 'py-8')} frame={<div className={cn(heroClass, 'min-h-80 lg:min-h-60')} />}>{() => null}</QueryState>}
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

function roundSince(shown: Summary, { data, isFetching }: { data?: Summary; isFetching: boolean }): RoundNow | undefined {
  if (!isFetching || !isToday(data) || isExtraRound(shown)) return undefined
  const session = keptSession()
  if (!session || session.pending.length === 0) return undefined
  const done = shown.introducedToday + shown.reviewedToday - shown.knownToday
  return session.learned + session.recalled + session.known > done ? roundIn(session, shown) : undefined
}

function isToday(summary?: Summary): summary is Summary {
  return summary?.date === studyDay()
}

function isExtraRound(summary: Summary | null) {
  return summary !== null && isDoneForToday(summary)
}

type TodayProps = { summary: Summary; round?: RoundNow; isOpening: boolean; onSignedOut: () => void }

function Today({ summary, round, isOpening, onSignedOut }: TodayProps) {
  const isHeroShown = useDeferredValue(true, !isOpening)
  const { lastImport, isUnfinished, isOutdated, dismiss } = useOutdatedContent()
  const readings = useReadings()
  const offers = useOffersLoading()
  const isHomeScreenHinted = useIsHomeScreenHinted(summary)
  const isRoundOver = !round && (inRound(summary) === 0 || summary.roundFinished)
  const loading = [readings, lastImport, ...(isRoundOver ? [offers] : [])]
  if (summary.wordCount === 0) {
    return (
      <section ref={fieldAtTop} className={heroClass}>
        <h1 className="text-3xl font-bold">還沒有單字</h1>
        <Button asChild className={cn(stateButton, 'mt-6 mb-5')}>
          <Link to="/import">匯入單字檔和音檔</Link>
        </Button>
      </section>
    )
  }
  const isFinishDay = finishedToday(summary)
  return (
    <div className="space-y-7 lg:grid lg:grid-cols-2 lg:items-start lg:gap-x-14 lg:gap-y-9 lg:space-y-0">
      {isFinishDay && <FinishedBook summary={summary} isHero />}
      <Assignment summary={summary} round={round} />
      {summary.learnedCount === 0 && (
        <div className="lg:col-span-full lg:flex lg:items-center lg:gap-14">
          <RowLink to="/book/known" Icon={ListChecks} className="mb-4 border-t lg:mb-0 lg:flex-1">
            挑出早就會的單字，不用再學
          </RowLink>
          <TextSizeSelect />
        </div>
      )}
      {isHeroShown && (
        <Steady until={loading} className="space-y-7 lg:space-y-0">
          <div className="space-y-7 lg:col-span-full lg:grid lg:grid-cols-2 lg:grid-rows-[auto_1fr] lg:items-start lg:gap-x-14 lg:gap-y-7 lg:space-y-0">
            <div className="peer space-y-7 empty:hidden">
              {isRoundOver ? <MoreToDo summary={summary} /> : <NextReading summary={summary} />}
              {isUnfinished ? <UnfinishedImport /> : isOutdated && <ContentUpdate onDismiss={dismiss} />}
            </div>
            {summary.activeDayCount > 0 && (
              <div className="peer-empty:col-span-full lg:col-start-1 lg:border-t lg:pt-5 lg:peer-empty:border-t-0 lg:peer-empty:pt-0">
                <Attendance summary={summary} />
              </div>
            )}
            <div className="lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:peer-empty:col-span-full lg:peer-empty:row-start-auto">
            {!isFinishDay && (hasFinishedBook(summary) ? <FinishedBook summary={summary} /> : <BookProgress summary={summary} />)}
            </div>
          </div>
          <div className="space-y-px empty:hidden lg:col-span-full">
            <SiteUpdate summary={summary} />
            {isHomeScreenHinted && <HomeScreenHint />}
          </div>
          <Tiles>
            {(summary.weekLearned ?? 0) > 0 && (
              <TileLink to={listeningPath('recent')} state={{ ...fromToday, plays: true }} Icon={Headphones}>
                用聽的複習最近學的
              </TileLink>
            )}
            <Preferences isBackupOverdue={summary.backupOverdue} isHomeScreenHinted={isHomeScreenHinted} onSignedOut={onSignedOut} />
          </Tiles>
        </Steady>
      )}
    </div>
  )
}

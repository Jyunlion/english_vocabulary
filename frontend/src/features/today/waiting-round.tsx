import type { ReactNode } from 'react'
import { BookOpen, CloudOff, ListChecks } from 'lucide-react'
import { IconLine } from '@/components/icon-line'
import { RowLink } from '@/components/row-link'
import { stepsLeft, wordsPending, type Session } from '@/features/study/session'
import { studyDay } from '@/lib/kept-today'
import type { Summary } from '@/lib/summary'
import { useOutbox, waitingText } from '@/lib/outbox'
import { FinishedRound, ToStudy } from './assignment'
import { RoundHero, type RoundNow } from './round-hero'
import { UnfinishedStory } from './story-link'
import { TodayPractices } from './today-practices'

export function WaitingRound({ session }: { session: Session }) {
  return <SessionHero session={session} />
}

export function roundIn(session: Session, summary?: Summary | null): RoundNow {
  const newWords = session.pending.filter(({ mode }) => mode === 'learn').length
  const asked = session.pending.length - newWords
  const learnedSince = summary ? Math.max(0, session.learned - (summary.introducedToday - summary.knownToday)) : 0
  const toRecall = summary ? Math.min(asked, summary.toRecall + learnedSince) : 0
  return { reviews: asked - toRecall, newWords, toRecall, steps: stepsLeft(session), done: session.learned + session.recalled + session.known }
}

function SessionHero({ session, title, children }: { session: Session; title?: string; children?: ReactNode }) {
  return (
    <RoundHero opening={title} {...roundIn(session)}>
      {children}
    </RoundHero>
  )
}

type OfflineRoundProps = { session: Session; isExtra: boolean }

export function OfflineRound(props: OfflineRoundProps) {
  return (
    <div className="space-y-7 lg:grid lg:grid-cols-2 lg:gap-x-14 lg:gap-y-9 lg:space-y-0">
      <OfflineRoundState {...props} />
      <TodayPractices date={studyDay()} />
      <UnfinishedStory />
    </div>
  )
}

function OfflineRoundState({ session, isExtra }: OfflineRoundProps) {
  const outbox = useOutbox()
  const saved = outbox.waiting > 0 || outbox.isStorageFull ? waitingText(outbox) : '現在連不上網站，紀錄先存在這台裝置，連上後自動儲存。'
  if (session.pending.length === 0) {
    return (
      <FinishedRound title="這一輪做完了" aside={<OfflineReading />}>
        <IconLine Icon={CloudOff}>{saved}</IconLine>
      </FinishedRound>
    )
  }
  if (isExtra) {
    const left = wordsPending(session)
    return (
      <FinishedRound title="今天的份做完了" aside={<OfflineReading />}>
        <IconLine Icon={CloudOff}>{saved}</IconLine>
        <div className="pt-4">
          <ToStudy>接著學，還剩 {left} 個</ToStudy>
        </div>
      </FinishedRound>
    )
  }
  return (
    <SessionHero session={session} title="離線也可以學">
      <IconLine Icon={CloudOff}>{saved}</IconLine>
    </SessionHero>
  )
}

function OfflineReading() {
  return (
    <div className="pt-4">
      <RowLink to="/book" Icon={BookOpen} className="border-t border-foreground/20">
        讀短文或查單字
      </RowLink>
      <RowLink to="/learned" Icon={ListChecks} className="border-foreground/20">
        練習學過的單字
      </RowLink>
    </div>
  )
}
